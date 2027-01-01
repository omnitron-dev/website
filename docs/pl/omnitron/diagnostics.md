---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj wyniki diagnostyki, śledź dowody i weryfikuj przywrócenie sprawności w CLI lub Konsoli."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Wynik diagnostyczny musi określać, co zawiodło, co zaobserwowano oraz co może
przywrócić działanie usługi. Omnitron stosuje ten sam kontrakt wyniku w poleceniach,
stanie zdrowia środowiska uruchomieniowego oraz adapterach powiadomień. Przechwycenie
zdarzenia nie oznacza odzyskania sprawności, a przyjęcie komunikatu przez brokera
nie oznacza, że odbiorca otrzymał wiadomość.

`doctor` sprawdza kompletny wewnętrzny schemat bazy danych, w tym tabelę
`metrics_samples` należącą do Titan. Standardowy test kontroli typów weryfikuje,
czy lista wymaganych tabel obejmuje zarówno odziedziczone tabele modułów, jak i
własne tabele Omnitron. Brakująca tabela metryk jest problemem bazy danych, a nie
prawidłowym, pustym wykresem.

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

`doctor --volumes-only` sprawdza na żądanie zamontowane wolumeny hosta (grupując
według odcisku gniazda, urządzenia oraz identyfikatora systemu plików i oznaczając
`capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` oraz `infra.health-probe`), natomiast
`--compare-volumes <file>` porównuje zapisany zrzut wolumenów
(`infra.volume-comparison`).

Diagnostyka węzła w Konsoli prezentuje te same wskaźniki stanu zdrowia co CLI.
Wskaźnik `runtime-diagnostics` zachowuje nierozwiązane błędy środowiska
uruchomieniowego. Rozwiń **Dowody i odzyskiwanie**, aby zobaczyć przyczyny, liczbę
wystąpień i kolejne kroki; odnośnik do logów zachowuje wybrany węzeł. Przełączenie
węzła natychmiast czyści odczyty poprzedniego węzła. Okno dialogowe wyświetla stan
ładowania, dopóki wybrany węzeł nie odpowie, a starsze żądanie nie może nadpisać
nowszego sprawdzenia.

| Granica błędu | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i steruje zamykaniem; Omnitron nadzoruje stan procesu i przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic, nieprzechwycone wyjątki i błędy uruchamiania generują ustrukturyzowaną, zredagowaną diagnostykę |
| Zadania zaplanowane | Czyszczenie sesji, metryki, ewaluacja alertów, sygnał pulsu floty, rotacja logów i replikacja zachowują stan błędu do czasu pomyślnego wykonania |
| Zależności startowe | Nieudane migracje, brak rejestracji w harmonogramie, telemetria, ślady oraz wybór lidera pozostają widoczne w stanie zdrowia |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofania i spójność migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Asynchroniczne błędy zwykłe i wieloznaczne docierają do wywołującego; błędy obserwatorów cyklu życia powiadomień obniżają stan zdrowia bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca skrzynka wychodząca alertów zachowuje oczekujące przejścia stanów i rejestruje błędy dostarczenia, w tym brak konsumentów |
| Transport powiadomień | Adapter diagnostyczny rozróżnia wiadomości zakolejkowane, duplikaty, niedostępnego konsumenta oraz nieudaną publikację |

Stan zdrowia środowiska uruchomieniowego jest ograniczoną projekcją tego procesu
demona, a nie drugim trwałym magazynem zdarzeń. Przechowuje maksymalnie 100
aktywnych kodów diagnostycznych i zlicza powtórzenia. Trwałym zapisem jest log
demona. Usunięte wpisy są raportowane jako utracone pokrycie projekcji; restart
czyści stan lokalny procesu, a nie log. Nieobsłużone awarie nie są automatycznie
oznaczane jako naprawione. Zadania okresowe czyszczą własny wynik dopiero po
kolejnym pomyślnym wykonaniu.

Awaryjna granica stderr wykorzystuje natywne zapisy synchroniczne. Pełny dysk,
zamknięty potok lub niezapisywalny deskryptor nie mogą wyemitować nieobsłużonego
błędu strumienia i zakończyć procesu nadrzędnego podczas raportowania innej awarii.
Nieudane zapisy zachowują licznik, ostatni błąd i znacznik czasu w stanie zdrowia
`runtime-diagnostics`, nawet po rozwiązaniu pierwotnego problemu. Wpisy te
pozostają w ograniczonej pamięci; niedostępna pamięć masowa oznacza, że nie są one
trwale zapisane. Kolejna udana próba zapisu wyjścia czyści bieżący błąd wyjścia,
podczas gdy licznik błędów pozostaje. Stan zdrowia ujścia loggera Titan oraz
trwały dziennik logów raportują własne błędy asynchroniczne i potwierdzenia zapisu;
przyjęcie wywołania logowania nie stanowi dowodu trwałego zapisu.

Monitor procesów obserwuje wyjątki bez zastępowania polityki zamykania Titan.
Zalogowanie wyjątku krytycznego nie czyni go bezpiecznym. Również prawidłowy stan
zdrowia nie dowodzi poprawności działania aplikacji: rejestruj domenowe kontrole
stanu zdrowia i monitoruj ich pokrycie. Starsze demony pozbawione wskaźnika
środowiska uruchomieniowego pojawiają się w poleceniu `doctor` jako
niezweryfikowane pokrycie.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej ze stron dwudyskowego lustra. Pozostały dysk obsługuje odczyty i zapisy, jednak kolejna awaria może odłączyć całą macierz. Wykres wolnego miejsca lub pomyślna kontrola stanu zdrowia aplikacji nie poinformują Cię, ile kopii danych pozostało.

Każdy demon Linux odczytuje własny inwentarz pamięci masowej jądra zgodnie z interwałem monitorowania. Wbudowana reguła **Zdegradowana pamięć masowa Linux** otwiera alert krytyczny przy pierwszym potwierdzonym uszkodzeniu. W przypadku macierzy lustrzanej RAID1 w tym samym incydencie mogą pojawić się następujące trzy obserwacje.

| Obserwacja jądra | Interpretacja operatora |
| --- | --- |
| `md0` raportuje `degraded=1` oraz jeden z dwóch elementów zsynchronizowany | Lustro utraciło redundancję. |
| `nvme1` raportuje `state=dead` | Linux nie może już używać tego kontrolera. |
| `nvme1n1` raportuje `sectors=0` | Przestrzeń nazw nie udostępnia obecnie żadnej pojemności użytkowej. |

Otwórz **Alerty**, aby zidentyfikować raportujący węzeł. Mając uprawnienia do odczytu systemu, przycisk **Sprawdź pamięć masową** przeniesie Cię bezpośrednio do zakładki **Pamięć masowa** tego hosta. Użyj `omnitron --json system --node <node-id>`, aby pobrać te same dane przez uwierzytelnioną sieć mesh. Błąd jądra wskazuje dotknięte urządzenia. Technik sprzętowy może wykorzystać te obserwacje do odróżnienia uszkodzonego dysku od problemów z gniazdem, kontrolerem lub zasilaniem.

Powtarzające się próbki aktualizują ten sam incydent. Odłączony węzeł, nieczytelne urządzenie lub nadal odbudowujące się lustro nie mogą potwierdzić odzyskania sprawności. Gdy demon zaobserwuje przywrócenie sprawności dotkniętych urządzeń lub powiązanych z nimi luster, rejestruje przejście w stan rozwiązany. Demon źródłowy dostarcza krytyczne przejścia stanów przez skonfigurowane ujście alertów. Kontroler wyświetla incydent po zsynchronizowaniu węzła. Najpierw zaktualizuj kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne miejsce bez raportowania stanu sprzętu.

## Proces, stan zdrowia i wymagania uruchomienia {#process-health-and-start-prerequisites}

`stack list`, `stack status` oraz Konsola wyświetlają cykl życia procesu oddzielnie
od stanu zdrowia aplikacji. **Działa** oznacza, że oczekiwane procesy zaobserwowano
w stanie online; nie dowodzi to jednak, że ich kontrole domenowe zakończyły się
powodzeniem. **Zdrowy**, **Ostrzeżenie o stanie zdrowia**, **Niezdrowy** oraz
**Stan zdrowia nieznany** opisują wyniki tych kontroli. Celowo zatrzymana aplikacja
ma stan zdrowia **Nie działa**, a nie sztucznie wygenerowany błąd sondy.

Szczegóły stosu zachowują informacje o aplikacji, fizycznym węźle oraz kontrolach
zakończonych błędem lub ostrzeżeniem. Zdrowa replika nie może ukryć niezaobserwowanej
repliki na innym węźle. Brakujące pomiary oraz nieudane odczyty właściciela lub
węzła pozostają nieznane. Współbieżne lokalne procesy odczytujące stan stosu
współdzielą jedną obserwację właściciela, a proces zastąpiony w trakcie tego odczytu
nie może odziedziczyć stanu zdrowia poprzedniego procesu. CLI i Konsola używają
tego samego odczytu za pośrednictwem funkcji `stackHealthReading` oraz `healthLabel`
z `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Wymagania uruchomienia** (`stack diagnose`) to osobna weryfikacja wstępna
w trybie tylko do odczytu: wyjaśnia, czego uruchomienie będzie wymagać lub co
zmieni. Nie uruchamia aplikacji i nie może przesądzać o stanie zdrowia przyszłego
uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w Konsoli
sprawdzają uprawnienia do aprowizacji przed weryfikacją wywnioskowanych usług.
W przypadku własności infrastruktury typu `controller` oraz `external` sekcja
**Własność infrastruktury** wyjaśnia, kto odpowiada za aprowizację/migracje, a
**Połączenia aplikacji** pozostają w stanie **nieznany** do momentu faktycznego
sprawdzenia osiągalności punktów końcowych, poświadczeń oraz schematu. Węzeł nie
tworzy zastępczych baz danych ani kontenerów, aby ten odczyt stał się zielony.
Sprzeczne deklaracje infrastruktury lub brakujące powiązanie źródłowe kontrolera
blokują diagnostykę z podaniem przyczyny konfiguracyjnej. Zobacz
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom `omnitron node check <id>` lub otwórz **Węzły → Diagnostyka**. Obie opcje korzystają z tego samego odczytu połączenia. Działająca aplikacja, maszyna osiągalna przez SSH oraz sprawna, uwierzytelniona sesja RPC to odrębne obserwacje.

Widoki stosów i wydań raportują **Inwentarz zaobserwowany** lub **Inwentarz niedostępny**. Ten drugi stan oznacza, że kontroler nie mógł odczytać własności aplikacji; nie dowodzi to, że host lub warstwa transportowa są offline. Topologia zachowuje taki węzeł jako **nieznany**, a `stack status` raportuje jego inwentarz jako **niezaobserwowany**. Użyj diagnostyki węzła, aby odróżnić awarię połączenia od niedostępnego właściciela procesu; replikacja może pozostawać aktywna nawet wtedy, gdy inwentarz aplikacji jest niedostępny.

| Obserwacja | Znaczenie i kolejny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Świeży sygnał heartbeat RPC i zweryfikowane poświadczenie usługi; replikację sprawdź osobno |
| Otwieranie / uwierzytelnianie | Nawiązywanie połączenia jest w toku |
| Rozłączono / ponawianie próby | Odczytaj błąd transportu, błąd czyszczenia, czas kolejnej próby oraz numer próby |
| Nieaktualny heartbeat | Bieżąca osiągalność jest nieznana; dawny udany ping nie świadczy o bieżącym stanie |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł raportuje potwierdzenia, ale nie potrafi wykazać wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Replikacja opóźniona | Wpisy oczekują, a przez 60 sekund nie dotarło żadne potwierdzenie |
| Błąd replikacji | Sprawdź zgłoszony błąd odczytu, pozyskiwania lub potwierdzania; zakolejkowane wpisy pozostają oczekujące |
| Stan replikacji nieznany | Brak niedawnego uwierzytelnionego połączenia lub świeżego odczytu replikacji |

Węzeł główny (master) domyślnie pobiera dane co 15 sekund. **Zsynchronizowano** oznacza pustą kolejkę. **Nadąża** wymaga zarówno niedawnego potwierdzenia, jak i najstarszego oczekującego wpisu młodszego niż 60 sekund. Samo świeże potwierdzenie nie wystarczy, aby to wykazać: duża, stara zaległość może nadal być nadrabiana. Starsze węzły bez informacji o wieku kolejki pokazują stan **dostarczanie aktywne, wiek kolejki niedostępny**, zamiast zielonego stanu synchronizacji. Szczegóły diagnostyczne obejmują `oldestPendingAgeMs`, lokalne dla węzła `lastSyncAgeMs` (aby uniknąć rozbieżności zegarów) oraz `deliveryRatePerSecond` w kroczącym oknie 60-sekundowym, z uwzględnieniem czasu bezczynności. Liczą się wyłącznie nowo potwierdzone wiersze; zduplikowane potwierdzenia nie odświeżają postępu. Błędy odczytu bazy danych propagują jako stan niedostępny, nigdy jako pusta kolejka. Starsze pole `connected` węzła podrzędnego (slave) reprezentuje jego opcjonalny kanał push i nie stanowi dowodu na działanie replikacji sterowanej przez węzeł główny. Nieudane żądanie statusu jest wyświetlane jako **niedostępne**, wraz z podaniem przyczyny.

Opcjonalny przekaźnik telemetrii ma własną, jawną obserwację, interpretowaną identycznie przez CLI i Konsolę za pomocą funkcji `relayReading(data)` z `@omnitron-dev/omnitron/relay-reading`. Kontroler korzystający z lokalnego agregatora bazy danych raportuje **lokalna baza danych**, nie wymagając zdalnego transportu. Zatrzymany przekaźnik, brakujący cel, awaria transportu lub odrzucone wpisy pozostają widoczne. Workery raportują **nie dotyczy**, ponieważ ich logi i metryki korzystają z trwałej skrzynki nadawczej replikacji (outbox); sprawdź powyższe potwierdzenia dla tej skrzynki. Jest to jawna odpowiedź węzła, nigdy domniemanie na podstawie braku błędu usługi. Starsze węzły bez tego kontraktu, nieudane uwierzytelnienie oraz nieudane odczyty pozostają w stanie **niedostępny** wraz z podaniem przyczyny, bez fabrykowania liczników zerowej utraty danych.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Zdarzenia rozłączenia Netron oraz awarie heartbeat wyzwalają ponowne łączenie z wykładniczym opóźnieniem (backoff) od 5 sekund do 2 minut. Czyszczenie połączenia peer oraz tunelu SSH działa niezależnie i ma łączny limit czasu 5 sekund, dzięki czemu zawieszone zamknięcie nie zablokuje kolejnych prób. Zastępcze połączenie uwierzytelnia się ponownie. Wartość `authenticated` staje się prawdziwa dopiero po zaakceptowaniu poświadczenia usługi przez ten węzeł peer i resetuje się przy rozłączeniu. Odpowiedzi od starego węzła peer nie mogą nadpisać jego stanu ani potwierdzić nowej pracy. Operacje RPC nie są ponawiane niejawnie; ponawianie dotyczy wyłącznie operacji idempotentnych, jawnie oznaczonych jako nadające się do powtórzenia.

`OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` oraz `lastPullAt`. Te znaczniki czasu opisują zaobserwowane stany, a nie gwarancje między odpytywaniami. Konsola odświeża otwarte okno diagnostyczne co pięć sekund i wstrzymuje żądania, gdy jest ono ukryte lub zajęte.

## Usługi klasyczne i ukończona praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie ekosystemu. Bez tej deklaracji pozostają w stanie `degraded` z kodem `readiness_not_configured`: samo `online` nie oznacza gotowości. Natywne aplikacje bootstrapowe używają `hooks.onHealthCheck`; opcjonalne sondy HTTP mogą uzupełniać ten werdykt.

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

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania oraz opcjonalnie dopasowuje dokładne pola JSON najwyższego poziomu. Sprawdza to zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. Dla frontendu użyj `/` bez `expect`; dla usługi użyj pól domenowych. Rozmiar odpowiedzi jest ograniczony do 64 KiB; diagnostyka nigdy nie zawiera treści odpowiedzi ani parametrów zapytania URL. Poświadczenia w URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po faktycznym ukończeniu pracy**, a nie według timera niezależnego od tej pracy:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Awarie powinny publikować stan `unhealthy` wraz z nazwanymi nieudanymi kontrolami i wskazówką naprawy. Początkowy raport `degraded` może wyjaśniać, że pierwszy cykl wciąż oczekuje. Poczekaj na zakończenie każdego zapisu; funkcja pomocnicza atomowo podmienia plik o uprawnieniach 0600. Poza supervisorem, gdy nie skonfigurowano ścieżki raportu, operacja nie wykonuje żadnego działania. Nie ma automatycznego zdrowego sygnału heartbeat. Ustaw limit świeżości tak, aby obejmował rzeczywistą pracę oraz jej normalny przedział bezczynności; brakujący, nieaktualny, uszkodzony lub pochodzący z przyszłości raport powoduje niespełnienie warunku gotowości.

Omnitron przekazuje do każdego klasycznego uruchomienia zmienne `OMNITRON_HEALTH_FILE` (rozwiązywaną względem `cwd` aplikacji) oraz świeży `OMNITRON_RUN_ID`. Wrappery muszą dziedziczyć te zmienne. Raport z wcześniejszego uruchomienia jest odrzucany. Inne języki mogą atomowo publikować ten sam kontrakt JSON zakodowany w UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas uniksowy w milisekundach w chwili zakończenia; użyj rzeczywistego czasu, a nie tego przykładu. Raporty akceptują od 1 do 32 nazwanych kontroli i maksymalnie 64 KiB. Dowiązania symboliczne oraz pliki specjalne są odrzucane. Ogólnej awarii nie można ukryć za pomocą zaliczonych kontroli. Workery bootstrapowe zamiast plików heartbeat używają hooka zdrowia Titan.

Pomiary są wyzwalane na żądanie przez czytniki stanu zdrowia. Równoległe odczyty współdzielą jedną sondę; wyniki są buforowane przez `intervalMs` (domyślnie 5 sekund). Zmiana konfiguracji lub uruchomienia unieważnia tę pamięć podręczną. Przejścia stanów generują zdarzenia `application.readiness.changed` w logach demona. Polecenie CLI `health`, zadeklarowane sondy `health-check` oraz Konsola korzystają z tych samych pomiarów. Po dodaniu deklaracji heartbeat zrestartuj powiązanego workera, aby otrzymał zmienne kanału.

### Niezmienne wydania {#immutable-releases}

Operator może dodać gotowość HTTP bez edytowania zainstalowanego wydania. W pliku `~/.omnitron/config.json` węzła pole `applicationReadiness` mapuje dokładne kwalifikowane nazwy aplikacji na ten sam kontrakt sondy. Na przykład:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Scal to pole z istniejącą konfiguracją demona; nie zastępuj pozostałych ustawień. Kontrolowany restart demona aktywuje tę zmianę. Symbole wieloznaczne oraz wstrzykiwanie heartbeat są odrzucane. Jest to rozwiązanie rezerwowe, gdy aplikacja nie ma deklaracji gotowości; deklaracja należąca do aplikacji ma pierwszeństwo. Natywny stan zdrowia domeny jest zawsze zachowywany. Nowe wydanie aplikacji powinno deklarować własny kontrakt, co pozwoli usunąć tę konfigurację rezerwową operatora podczas normalnego wdrożenia.

## Stan kontenerów i intencja stosu {#container-state-and-stack-intent}

Wskaźnik Dockera odczytuje stan z Dockera oraz lokalnego rejestru stosów. Kontenery włączonego lub uruchomionego lokalnego stosu są wymagane: brakujące lub zatrzymane kontenery powodują negatywną ocenę zdrowia. Kontrole zdrowia w stanie niezdrowym lub uruchamiania pozostają widoczne. Czysto zatrzymany kontener znanego wyłączonego lokalnego stosu jest raportowany jako celowo nieaktywny; jego stary, nieudany wynik healthchecka nie jest traktowany jako bieżąca awaria. Mechanizm ten nigdy nie uruchamia, nie usuwa ani nie odtwarza kontenerów. Zatrzymany kontener pominięty w **bieżącym inwentarzu uzgadniacza** swojego aktywnego stosu jest raportowany jako wycofany. Sama zgodna nazwa stosu nie dowodzi wycofania. Wycofany kontener, który wciąż działa, pozostaje ostrzeżeniem, a brakujące wymagane kontenery nadal powodują błąd.

Nieznana własność stanowi ostrzeżenie, a nie dowód, że kontener jest zbędny. Niezaładowana konfiguracja, niezarejestrowane stosy oraz nieudane odczyty stanu pożądanego pozostają jawne. Przed zmianą intencji sprawdź konfigurację projektu, uruchamianie stosu oraz logi kontenerów. Niedostępność Dockera powoduje błąd wskaźnika nawet wtedy, gdy buforowany stan uzgadniacza deklarował gotowość. Wszystkie jednoczesne przyczyny awarii są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że nadzorowany proces jest uruchomiony. Worker ze sprawną pętlą zdarzeń nadal może nie być w stanie zatwierdzać danych ani ukończyć swojej operacji biznesowej.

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

Nazwij wadliwą zależność lub strumień. Dołącz stabilny kod błędu, zaobserwowany warunek, wpływ na usługę oraz kolejną przydatną weryfikację. Zwróć te informacje w `checks[].message`; prywatny obiekt `details` nie jest przekazywany jako kontrole diagnostyczne. Demon poprzedza je prefiksem z nazwą aplikacji lub procesu i przekazuje te same komunikaty do `omnitron health <app>` oraz widoku stanu zdrowia aplikacji w Konsoli.

- Badaj pomyślnie wykonaną pracę i świeżość danych, a nie samą łączność. Redis może odpowiadać na `PING`, jednocześnie odrzucając zapisy z powodu błędu OOM; kolektor może odbierać zdarzenia, nie zatwierdzając żadnego z nich.
- Uwzględnij każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle oraz nieczytelne odpowiedzi nie mogą zostać uznane za zdrowe przez pustą listę lub domyślny status.
- Zachowaj werdykt awarii workera podczas adaptacji starszego formatu raportowania zdrowia. Nie podnoś jego statusu tylko dlatego, że adapter nie potrafi zidentyfikować przyczyny.
- Loguj przejścia między awarią a powrotem do sprawności za pomocą strukturalnego loggera Titan. Dołączaj identyfikator zasobu i dowody, pomijaj niezmienione pozytywne odpytania oraz unikaj sekretów i surowych ładunków żądań.
- Przywracaj stan zdrowy dopiero po pomyślnym wykonaniu wymaganej pracy. Ponowne połączenie źródła może pozostawić okno danych niekompletne przez kilka minut; zachowaj to wyjaśnienie do czasu, aż okno będzie nadawać się do użycia. Nie usuwaj dowodów awarii ani nie zmyślaj brakujących danych.

Aby zagregować już ukończone kontrole domenowe w jeden obiekt `AppHealthAnswer` bez powtarzania sond (przy zachowaniu tolerowanych błędów niekrytycznych), użyj funkcji `aggregateAppHealth(checks, { running, nonCritical })` eksportowanej z `@omnitron-dev/omnitron/health`.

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

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne poza niezmiennymi artefaktami workera. Zweryfikuj przypięte artefakty przed aktywacją i po niej, a także restartuj wyłącznie dotkniętego workera. Odzyskiwanie operacyjne nie może po cichu tworzyć nowej implementacji pod istniejącą tożsamością eksperymentu.

## Nadzoruj konserwację za pomocą tego samego kontraktu kondycji {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację ekosystemową, gdy wymaga ona niezależnego cyklu życia. Użyj Titan Scheduler do obsługi interwałów, zapobiegania nakładaniu się wykonań oraz zamykania. Zwracaj nazwane sprawdzenia przez `onHealthCheck`, aby CLI i Console raportowały tę samą politykę, ostatnią ukończoną próbę, pojemność zależności oraz akcję naprawczą. Sam impuls harmonogramu nie jest dowodem na to, że jego operacja zakończyła się powodzeniem.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga zarówno granicy wieku, jak i potwierdzenia przez każdą grupę konsumentów. Sprawdzaj pozycje grup i oczekujące wpisy atomowo wraz z usuwaniem; granica obliczona na podstawie wcześniejszej obserwacji może być już nieaktualna. Odmów czyszczenia, gdy brakuje wymaganego konsumenta dziennika. Ograniczaj ilość pracy na cykl i ponawiaj próbę poprzez ponowne obliczenie granicy po utraconej odpowiedzi. Domyślnie ustawiaj komponent konserwacyjny wielokrotnego użytku w tryb obserwacji; aktywne usuwanie uczyń jawną polityką wdrożenia.

Odzyskiwanie pojemności musi pozostać możliwe wtedy, gdy zwykłe zapisy są odrzucane. Na przykład przycinanie strumienia w locie dołączone do `XADD` nie może zwolnić pamięci, gdy Redis odrzuca cały zapis błędem OOM. Przetestuj niezależne czyszczenie w warunkach tej rzeczywistej awarii, a także przy oczekujących wpisach, nieprzeczytanych zaległościach, wielu konsumentach oraz tworzeniu konsumenta między obserwacją a wykonaniem. Wskaźnik pojemności musi odczytywać budżet zapisu i zachowywać stan awarii do momentu wznowienia użytecznej pracy.

Loguj przejścia stanów i ograniczone podsumowania wykonanej pracy, a nie każde udane odpytanie. Pokazuj tryb wyłącznie obserwacji oraz zablokowane czyszczenie jako zdegradowaną gotowość wraz z powodem zachowania danych. Oddzielaj konserwację od niemutowalnych artefaktów aplikacji, gdy zmiana polityki operacyjnej nie może zmieniać zarejestrowanej implementacji eksperymentu. Udokumentuj również własne limity retencji producenta; strażnik konserwacji nie może dawać silniejszych gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` albo z `@omnitron-dev/titan/diagnostics` w samodzielnej aplikacji Titan.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz opcjonalne działanie naprawcze.
- `DiagnosticEvent`: znalezisko wraz z `eventId`, znacznikiem czasu, źródłem, stanem zgłoszenia/rozwiązania oraz opcjonalnymi identyfikatorami korelacji lub zasobu.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie zakolejkowania lub duplikatu albo odrzuca wywołanie.
- `describeError`: ograniczone pod względem długości i odporne na cykle formatowanie zagnieżdżonych przyczyn, w tym `AggregateError` i kodów sterowników baz danych. `describeError(error, 0, sensitiveValues)` redaguje ponadto przekazane wartości poświadczeń przed obcięciem komunikatów lub zagnieżdżonych przyczyn; użyj tej funkcji, gdy błąd podprocesu może zawierać poświadczenia jako argumenty pozycyjne.
- `sanitizeDiagnostic`: weryfikuje kontrakt, przepuszcza pola na podstawie listy dozwolonych pól, redaguje typowe formy poświadczeń oraz ogranicza długość tekstu i dowodów przed dostarczeniem.

Wysyłaj wyłącznie fakty operacyjne. Redagowanie poświadczeń jest mechanizmem obronnym, a nie przyzwoleniem na dołączanie treści żądań, danych osobowych, literałów SQL czy dowolnych metadanych. Surowe stosy wywołań, nagłówki i obiekty ładunku nie są przekazywane przez adapter.

## Opcjonalny adapter powiadomień Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo rozdzielone. Uniwersalny mostek korzysta ze skonfigurowanego transportu `titan-notifications`, jego kolejki, polityki ponowień oraz kolejki DLQ. Nie tworzy konkurencyjnego silnika dostarczania i niczego nie wysyła, dopóki nie zostanie jawnie podpięty i wywołany.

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

Zarejestruj konsumenta przed publikacją. Komunikaty używają typu `operational.diagnostic` oraz metadanych `schemaVersion: 1`. Domyślnym kanałem jest `diagnostics.operational`; zdarzenia krytyczne i błędów żądają priorytetu pilnego lub wysokiego. Deduplikacja wykorzystuje tożsamość zdarzenia i przejście stanu w 24-godzinnym oknie transportowym. Używaj tej samej tożsamości przy kolejnych próbach. Dostarczenie poza tym oknem może skutkować duplikatem, a odbiorcy muszą pozostać idempotentni. Potwierdzenie zakolejkowania potwierdza przyjęcie wyłącznie przez brokera. Potwierdzenie konsumenta, ponowienia i obsługa DLQ decydują o dalszym dostarczeniu; nie deklaruje się gwarancji dokładnie jednokrotnego dostarczenia end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną publikację. Awaria pojedynczego strumienia odrzuca cały fan-out, nawet jeśli inne strumienie go zaakceptowały. Ponów próbę z tą samą tożsamością zdarzenia: potwierdzone strumienie zdeduplikują ponowienie, podczas gdy strumienie, które zawiodły, będą mogły je przyjąć. Awarie Redis i nieprawidłowe potwierdzenia nigdy nie są traktowane jako duplikaty. Przyczyny po stronie transportu są zachowywane z zredagowanymi poświadczeniami, włącznie z sytuacją, gdy obserwator błędów zawiedzie równolegle z publikacją. Pozwala to istniejącemu trwałemu producentowi zachować oczekujący rekord, dopóki wszystkie pasujące strumienie nie potwierdzą zdarzenia.

Jawne klucze deduplikacji zachowują znaki interpunkcyjne poprzez kodowanie procentowe. Podczas aktualizacji klucze wcześniej zmieniane przez podstawianie podkreślnikiem rozpoczynają nowe okno deduplikacji brokera. Idempotentność konsumenta musi obejmować ponowienia przekraczające tę granicę wdrożenia.

## Podłącz istniejącą skrzynkę nadawczą alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek `monitoring.alertSink` na wspólny kontrakt. Wywołaj ją z udostępnionej metody skonfigurowanej jako ujście alertów. Zachowuje ona stabilne tożsamości między ponowieniami i tworzy osobne tożsamości zdarzeń dla aktywacji oraz rozwiązania alertu.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Skrzynka nadawcza alertów dostarcza obecnie przejścia alertów krytycznych do skonfigurowanych ujść. Ten adapter nie przekazuje automatycznie wszystkich wierszy logów ani znalezisk z czasu wykonania. Jego znacznik czasu rejestruje odbiór w adapterze; oryginalna tożsamość alertu pozostaje dostępna do korelacji. Routing komunikatorów, poświadczenia, polityka odbiorców i eskalacja należą do obowiązków konsumenta, które należy dodać osobno.

## Lista kontrolna wstrzykiwania awarii {#failure-injection-checklist}

Przetestuj odmowę dostępu, nieosiągalną bazę danych, błąd wycofania transakcji, brakującego konsumenta alertów, odrzuconą procedurę obsługi zdarzeń oraz odzyskiwanie po każdej przejściowej awarii. Sprawdź pierwotną przyczynę, stan kondycji i kod wyjścia, a następnie upewnij się, że ponowienia nie powtarzają zatwierdzonych efektów. [Gwarancje migracji](migrations.md) opisują granice transakcji i sum kontrolnych używane przez wszystkie warstwy frameworka.


## Wyczerpanie pamięci masowej i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest natychmiast obserwowany i zachowywany przez rezydującego właściciela. Nie staje się nieobsłużonym odrzuceniem obietnicy. Migawki właściciela raportują oczekujące zapisy, liczbę nieudanych zapisów oraz bieżący błąd utrwalania; `execution.state-persistence` udostępnia to samo znalezisko w statusie kondycji w CLI i Console. Późniejsza udana **pełna** migawka lub wyczyszczenie mogą przywrócić trwałość bieżącego stanu. Do tego czasu opróżnianie stanu właściciela jest odrzucane, a czystego zamknięcia nie można poświadczyć.

Wskaźnik kondycji `log-sinks` raportuje awarie docelowych ujść backendu oraz luki w bajtach. `execution.log-sinks` raportuje równoważne dowody dla rezydującego właściciela. Sprawne dzienniki nadal otrzymują rekordy, gdy inne miejsce docelowe jest pełne. Późniejsze udane zapisy nie wymazują wcześniejszych niepotwierdzonych ani utraconych bajtów, a niestandardowa treść błędu transportu jest wykluczona z odpowiedzi kondycji. Sprawdź pojemność ujść i zachowane dzienniki przed sformułowaniem twierdzenia o kompletności danych historycznych.

Sam zerowy kod wyjścia backendu nie dowodzi zamierzonego zamknięcia platformy. Gdy właściciela już nie ma, nadzorca wymaga potwierdzenia `clean:true` pasującego do zaobserwowanego PID właściciela oraz bieżącego rozruchu hosta, zanim zakończy działanie ze statusem zatrzymanym. Brudne, brakujące lub nieaktualne potwierdzenie utrzymuje guardiana w stanie zablokowanym z powodem uzgodnienia; nigdy nie uruchamia on kolejnego właściciela ponad działającymi procesami aplikacji. Jeśli nie można zapisać własnego pliku stanu nadzorcy, jego prywatny status zachowuje ten błąd utrwalania w pamięci.

Na zarządzanych węzłach głównych z wirtualnymi `storageRoots` komponent `ControllerMetricsStorage` chroni rezerwy hosta, odraczając zapisy metryk PostgreSQL poniżej progu rezerwy `1/16` (przy zachowaniu aktywnego czyszczenia retencji) oraz ograniczając częstotliwość powtarzających się okresowych pomiarów (`sampledOut` vs `droppedSamples`; zobacz [ochronę rezerwy hosta wirtualnego](./observability.md#virtual-host-reserve-protection)). Zaufane harmonogramy wsadowe oparte na [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) zgłaszają `StorageJournalFullError` (`reason: 'limit' | 'storage'`) po osiągnięciu limitu przestrzeni lub slotów dziennika i uzgadniają przerwane zgłoszenia za pomocą `reconcile(id)` bez wydawania nowych rezerwacji.
