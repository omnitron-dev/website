---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj ustalenia diagnostyczne, śledź dowody i weryfikuj przywracanie sprawności w CLI lub Console."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Diagnostyka musi określać, co zawiodło, co zaobserwowano oraz co może przywrócić
działanie usługi. Omnitron stosuje ten sam kontrakt ustaleń w poleceniach, kontroli
stanu środowiska uruchomieniowego oraz w adapterach notyfikacji. Przechwycenie
zdarzenia nie oznacza przywrócenia sprawności, a przyjęcie komunikatu przez brokera
nie potwierdza, że dotarł on do konkretnej osoby.

Polecenie `doctor` sprawdza cały wewnętrzny schemat bazy danych, w tym tabelę
`metrics_samples` modułu Titan. Standardowe sprawdzanie typów w testach
weryfikuje, czy lista wymaganych tabel obejmuje zarówno dziedziczone tabele modułów,
jak i własne tabele platformy Omnitron. Brak tabeli metryk jest ustaleniem
bazodanowym, a nie poprawnym pustym wykresem.

## Badanie awarii {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Diagnostyka węzła w Console pokazuje te same wskaźniki stanu co CLI. Wskaźnik
`runtime-diagnostics` zachowuje nierozwiązane awarie środowiska uruchomieniowego.
Rozwiń sekcję **Dowody i odzyskiwanie**, aby zobaczyć przyczyny, liczbę wystąpień
i dalsze kroki; link do logów zachowuje wybrany węzeł. Przełączenie węzłów
natychmiast czyści odczyty poprzedniego węzła. Okno dialogowe wyświetla stan
ładowania, dopóki wybrany węzeł nie odpowie, a starsze żądanie nie może nadpisać
nowszego sprawdzenia.

| Granica awarii | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i steruje zamykaniem; Omnitron nadzoruje stan procesu oraz przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic (unhandled rejections), nieprzechwycone wyjątki i błędy uruchamiania tworzą ustrukturyzowaną diagnostykę z ukrytymi danymi wrażliwymi |
| Zadania cykliczne | Czyszczenie sesji, metryki, ewaluacja alertów, sygnał życia (heartbeat) floty, rotacja logów i replikacja zachowują stan awarii do następnego pomyślnego przebiegu |
| Zależności startowe | Nieudane migracje, brak rejestracji w harmonogramie, telemetria, ślady (traces) oraz wybór lidera pozostają widoczne w stanie zdrowia |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofywania (rollback) i integralność migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Asynchroniczne błędy zwykłych obserwatorów i obserwatorów z symbolem wieloznacznym (wildcard) trafiają do wywołującego; błędy obserwatorów cyklu życia notyfikacji obniżają ocenę stanu bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca kolejka wychodząca (outbox) alertów zatrzymuje oczekujące przejścia stanów i zapisuje błędy dostarczania, w tym brak konsumentów |
| Transport notyfikacji | Adapter diagnostyczny rozróżnia stany: w kolejce, duplikat, niedostępny konsument oraz nieudana publikacja |

Stan środowiska uruchomieniowego jest ograniczoną projekcją bieżącego procesu
demona, a nie drugim trwałym magazynem zdarzeń. Przechowuje co najwyżej 100
aktywnych kodów diagnostycznych i zlicza ich powtórzenia. Trwałym zapisem jest log
demona. Wyparte wpisy są raportowane jako utrata pokrycia projekcji; restart czyści
stan lokalny procesu, lecz nie log. Nieobsłużone awarie nie są automatycznie
oznaczane jako naprawione. Zadania okresowe czyszczą własne ustalenie dopiero po
kolejnym pomyślnym wykonaniu.

Awaryjna warstwa wyjścia stderr wykorzystuje natywne zapisy synchroniczne.
Pełny dysk, zamknięty potok lub deskryptor bez możliwości zapisu nie mogą wywołać
nieobsłużonego błędu strumienia i zakończyć procesu właściciela podczas raportowania
innej awarii. Nieudane zapisy zachowują swój licznik, ostatni błąd i znacznik czasu
we wskaźniku stanu `runtime-diagnostics`, nawet po ustąpieniu pierwotnego ustalenia.
Te rekordy pozostają w ograniczonej pamięci; niedostępna pamięć masowa oznacza, że
nie są trwale zapisywane. Kolejna udana próba zapisu na wyjście czyści bieżący błąd
wyjścia, natomiast licznik niepowodzeń pozostaje bez zmian. Stan odbiornika (sink)
loggera Titan oraz trwały dziennik logów zgłaszają własne błędy asynchroniczne
i potwierdzenia zatwierdzenia (commit); przyjęcie wywołania logowania nie dowodzi
trwałości zapisu.

Monitor procesu obserwuje wyjątki bez zastępowania polityki zamykania modułu Titan.
Zapisanie krytycznego wyjątku w logu nie czyni go bezpiecznym. Status oznaczający
zdrowy stan nie dowodzi też poprawności działania aplikacji: rejestruj domenowe
kontrole stanu i monitoruj ich pokrycie. Starsze demony bez wskaźnika stanu środowiska
uruchomieniowego pojawiają się w poleceniu `doctor` jako niesprawdzony obszar
pokrycia.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej strony dwudyskowej macierzy lustrzanej (mirror). Pozostały dysk obsługuje odczyty i zapisy, ale kolejna awaria może wyłączyć całą macierz. Wykres wolnego miejsca ani pomyślna kontrola stanu aplikacji nie powiedzą, ile kopii danych nadal istnieje.

Każdy demon Linux odczytuje własną inwentaryzację pamięci masowej jądra systemu zgodnie z interwałem monitorowania. Wbudowana reguła **Zdegradowana pamięć masowa Linux** otwiera alert krytyczny przy pierwszej potwierdzonej usterce. W przypadku macierzy lustrzanej RAID1 wszystkie trzy poniższe obserwacje mogą pojawić się w tym samym incydencie.

| Obserwacja jądra systemu | Interpretacja dla operatora |
| --- | --- |
| `md0` zgłasza `degraded=1` oraz jeden z dwóch elementów w synchronizacji | Macierz lustrzana utraciła nadmiarowość. |
| `nvme1` zgłasza `state=dead` | System Linux nie może już korzystać z tego kontrolera. |
| `nvme1n1` zgłasza `sectors=0` | Przestrzeń nazw (namespace) nie udostępnia obecnie żadnej użytecznej pojemności. |

Otwórz sekcję **Alerty**, aby zidentyfikować węzeł zgłaszający problem. Przy uprawnieniu do odczytu informacji systemowych przycisk **Sprawdź pamięć masową** przeniesie Cię bezpośrednio do karty **Pamięć masowa** tego hosta. Użyj polecenia `omnitron --json system --node <node-id>`, aby pobrać te same dane przez uwierzytelnioną sieć mesh. Usterka jądra wskazuje dotknięte urządzenia. Technik sprzętowy może wykorzystać te obserwacje do odróżnienia awarii dysku od problemów z gniazdem, kontrolerem lub zasilaczem.

Powtarzające się próbki aktualizują ten sam incydent. Rozłączony węzeł, nieczytelne urządzenie ani wciąż odbudowująca się macierz lustrzana nie mogą potwierdzić przywrócenia sprawności. Gdy demon zaobserwuje przywrócenie dotkniętych urządzeń lub powiązanych z nimi macierzy lustrzanych, zapisuje przejście do stanu rozwiązanego. Demon źródłowy dostarcza przejścia krytyczne przez swój skonfigurowany odbiornik alertów (alert sink). Kontroler wyświetla incydent po zsynchronizowaniu węzła. Najpierw aktualizuj kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne miejsce bez raportowania stanu sprzętu.

## Proces, stan zdrowia i wymagania wstępne uruchomienia {#process-health-and-start-prerequisites}

Polecenia `stack list`, `stack status` oraz Console pokazują cykl życia procesu
oddzielnie od stanu zdrowia aplikacji. Status **Działa** oznacza, że oczekiwane
procesy zostały zaobserwowane jako aktywne; nie dowodzi to, że ich kontrole
domenowe przeszły pomyślnie. Statusy **Zdrowy**, **Ostrzeżenie o stanie**,
**Niezdrowy** i **Nieznany stan** opisują wyniki tych kontroli. Celowo zatrzymana
aplikacja ma status **Nie działa** zamiast fikcyjnej awarii sondy.

Widok szczegółów stosu zachowuje informacje o aplikacji, fizycznym węźle oraz
nieudanych kontrolach lub kontrolach z ostrzeżeniem. Zdrowa replika nie może ukryć
niezaobserwowanej repliki na innym węźle. Brakujące pomiary oraz nieudane odczyty
z właściciela procesu lub węzła pozostają w stanie nieznanym. Współbieżne lokalne
odczyty stosu współdzielą jedną obserwację właściciela, a proces zastąpiony w
trakcie takiego odczytu nie może odziedziczyć stanu zdrowia poprzedniego procesu.
CLI i Console korzystają z tego samego odczytu.

Sekcja **Wymagania wstępne uruchomienia** (`stack diagnose`) to osobna kontrola
wstępna (preflight) tylko do odczytu: wyjaśnia, czego wymagałoby uruchomienie lub
co by zmieniło. Nie uruchamia aplikacji i nie może określić stanu zdrowia
przyszłego uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

Polecenie `omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w
Console sprawdzają podmiot uprawniony do udostępniania infrastruktury (provisioning)
przed weryfikacją wywnioskowanych usług. W przypadku własności infrastruktury typu
`controller` i `external` sekcja **Własność infrastruktury** wyjaśnia, kto odpowiada
za udostępnianie i migracje, a sekcja **Połączenia aplikacji** pozostaje w stanie
**nieznany** do momentu faktycznego sprawdzenia osiągalności punktu końcowego,
poświadczeń oraz schematu. Węzeł nie tworzy zastępczych baz danych ani kontenerów,
aby uzyskać zielony wynik tego odczytu. Sprzeczne deklaracje infrastruktury lub
brakujące powiązanie źródłowe kontrolera blokują diagnostykę z podaniem przyczyny
konfiguracyjnej. Zobacz
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom polecenie `omnitron node check <id>` lub otwórz sekcję **Węzły → Diagnostyka**.
Oba sposoby korzystają z tego samego odczytu połączenia. Działająca aplikacja,
maszyna osiągalna przez SSH oraz działająca uwierzytelniona sesja RPC to oddzielne
obserwacje.

Widoki stosów i wydań zgłaszają status **Inwentaryzacja zaobserwowana** lub
**Inwentaryzacja niedostępna**. Ten drugi oznacza, że kontroler nie mógł odczytać
własności aplikacji; nie dowodzi to, że host lub transport są wyłączone. Topologia
zachowuje taki węzeł jako **nieznany**, a `stack status` zgłasza jego
inwentaryzację jako **niezaobserwowaną**. Skorzystaj z diagnostyki węzła, aby
odróżnić awarię połączenia od niedostępnego właściciela procesu; replikacja może
pozostawać aktywna, gdy inwentaryzacja aplikacji jest niedostępna.

| Obserwacja | Znaczenie i kolejny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Świeży sygnał życia (heartbeat) RPC i zweryfikowane poświadczenie usługi; replikację sprawdź osobno |
| Otwieranie / uwierzytelnianie | Trwa nawiązywanie połączenia |
| Rozłączono / ponawianie próby | Odczytaj błąd transportu, błąd czyszczenia zasobów, czas kolejnej próby i numer próby |
| Nieaktualny sygnał życia (heartbeat) | Bieżąca osiągalność jest nieznana; stary udany ping nie świadczy o aktualnym stanie |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł zgłasza potwierdzenia, lecz nie może udowodnić wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Replikacja opóźniona | Wpisy oczekują, a przez 60 sekund nie dotarło żadne potwierdzenie |
| Awaria replikacji | Sprawdź zgłoszony błąd odczytu, przyjmowania danych (ingestion) lub potwierdzania; zakolejkowane wpisy pozostają oczekujące |
| Stan replikacji nieznany | Brak świeżego uwierzytelnionego połączenia lub aktualnego odczytu replikacji |

Węzeł główny (master) standardowo pobiera dane co 15 sekund. Status **Zsynchronizowany**
oznacza pustą kolejkę. Status **Na bieżąco** wymaga zarówno świeżego potwierdzenia,
jak i najstarszego oczekującego wpisu młodszego niż 60 sekund. Samo świeże
potwierdzenie nie wystarczy: duża stara zaległość może być nadal nadrabiana.
Starsze węzły bez danych o wieku kolejki wyświetlają status **dostarczanie aktywne,
wiek kolejki niedostępny** zamiast zielonego stanu synchronizacji. Szczegóły
diagnostyczne obejmują `oldestPendingAgeMs`, lokalny dla węzła `lastSyncAgeMs`
(aby uniknąć rozbieżności zegarów) oraz `deliveryRatePerSecond` w kroczącym oknie
60-sekundowym z uwzględnieniem czasu bezczynności. Wliczane są wyłącznie nowo
potwierdzone wiersze; zduplikowane potwierdzenia nie odświeżają postępu. Błędy
odczytu z bazy danych są propagowane jako niedostępność, nigdy jako pusta kolejka.
Starsze (legacy) pole `connected` węzła podrzędnego (slave) reprezentuje jego
opcjonalny kanał push i nie stanowi dowodu dotyczącego replikacji sterowanej przez
węzeł główny. Nieudane żądanie statusu jest wyświetlane jako **niedostępny** wraz
z podaniem przyczyny.

Opcjonalny przekaźnik telemetrii ma własną jawną obserwację. Kontroler korzystający
z lokalnego agregatora bazodanowego zgłasza status **lokalna baza danych** bez
konieczności posiadania zdalnego transportu. Zatrzymany przekaźnik, brakujący cel,
awaria transportu lub porzucone wpisy pozostają widoczne. Węzły robocze (workery)
zgłaszają status **nie dotyczy**, ponieważ ich logi i metryki wykorzystują trwałą
kolejkę wychodzącą (outbox) replikacji; sprawdź powyższe dowody jej potwierdzeń.
Jest to jawna odpowiedź węzła, nigdy wniosek wyciągnięty z błędu o brakującej
usłudze. Starsze węzły nieobsługujące tego kontraktu, nieudane uwierzytelnianie
oraz nieudane odczyty pozostają w stanie **niedostępny** wraz z podaniem przyczyny,
bez fikcyjnych liczników zerowej utraty danych.

Zdarzenia rozłączenia Netron oraz awarie sygnału życia (heartbeat) wyzwalają
ponowne łączenie z opóźnieniem (backoff) od 5 sekund do 2 minut. Czyszczenie
połączenia z partnerem (peer) i tunelu SSH przebiega niezależnie i ma wspólny
pięciosekundowy limit czasu, dzięki czemu zawieszone zamykanie nie zablokuje
ponownych prób. Zastępcze połączenie przechodzi ponowne uwierzytelnianie. Pole
`authenticated` przyjmuje wartość true dopiero po zaakceptowaniu poświadczenia
usługi przez tego partnera i resetuje się po rozłączeniu. Odpowiedzi od starego
partnera nie mogą nadpisać jego stanu ani potwierdzić nowej pracy. Operacje RPC
nie są powtarzane niejawnie; wyłącznie jawnie ponawialne, idempotentne operacje
włączają mechanizm ponawiania.

Metoda `OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` oraz `lastPullAt`. Te znaczniki czasu opisują
chwile obserwacji, a nie gwarancje między kolejnymi odpytaniami. Console odświeża
otwarte okno dialogowe diagnostyki co pięć sekund i wstrzymuje żądania, gdy jest
ono ukryte lub zajęte.

## Klasyczne usługi i ukończona praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie ekosystemu. Bez tej deklaracji pozostają w stanie `degraded` z kodem `readiness_not_configured`: wyłącznie status `online` nie potwierdza gotowości. Natywne aplikacje korzystające z mechanizmu bootstrap używają `hooks.onHealthCheck`; opcjonalne sondy HTTP mogą uzupełniać ten werdykt.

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

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania i opcjonalnie sprawdza dokładne dopasowanie pól najwyższego poziomu w formacie JSON. Weryfikuje to zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. Dla frontendu użyj `/` bez `expect`; dla usługi użyj pól domenowych. Rozmiar odpowiedzi jest ograniczony do 64 KiB; diagnostyka nigdy nie zawiera treści odpowiedzi ani parametrów zapytania URL. Poświadczenia osadzone w adresie URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po rzeczywistym ukończeniu pracy**, a nie według timera niezależnego od niej:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Awarie powinny publikować stan `unhealthy` wraz z nazwanymi nieudanymi kontrolami i wskazówką naprawczą. Początkowy raport `degraded` może wyjaśniać, że pierwszy cykl nadal oczekuje na wykonanie. Oczekuj na zakończenie każdego zapisu; funkcja pomocnicza atomowo zastępuje plik z uprawnieniami 0600. Poza procesem nadzorującym, gdy ścieżka raportu nie jest skonfigurowana, wywołanie nie wykonuje żadnej operacji (no-op). Nie istnieje automatyczny sygnał heartbeat potwierdzający prawidłowy stan. Ustaw limit świeżości tak, aby obejmował rzeczywisty czas pracy oraz typowy okres bezczynności; brakujący, nieaktualny, uszkodzony lub pochodzący z przyszłości raport powoduje niepowodzenie kontroli gotowości.

Omnitron przekazuje do każdego klasycznego uruchomienia zmienne `OMNITRON_HEALTH_FILE` (rozwiązywaną względem katalogu `cwd` aplikacji) oraz nowe `OMNITRON_RUN_ID`. Wrappery muszą dziedziczyć te zmienne. Raport z wcześniejszego uruchomienia jest odrzucany. W innych językach można atomowo publikować ten sam kontrakt JSON zakodowany w UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas uniksowy w milisekundach w momencie ukończenia pracy; używaj rzeczywistego czasu, a nie wartości z przykładu. Raporty akceptują od 1 do 32 nazwanych kontroli i maksymalnie 64 KiB. Dowiązania symboliczne oraz pliki specjalne są odrzucane. Ogólnego błędu nie można ukryć za pomocą kontroli, które zakończyły się powodzeniem. Workery uruchamiane przez mechanizm bootstrap używają hooka zdrowia Titan zamiast plików heartbeat.

Pomiary są wykonywane na żądanie przez komponenty odczytujące stan zdrowia. Równoczesne odczyty współdzielą jedną sondę; wyniki są buforowane przez czas `intervalMs` (domyślnie 5 sekund). Zmiana konfiguracji lub ponowne uruchomienie unieważnia ten bufor. Zmiany stanu generują zdarzenia `application.readiness.changed` w dzienniku demona. Polecenie CLI `health`, zadeklarowane sondy `health-check` oraz Console korzystają z tych samych pomiarów. Po dodaniu deklaracji heartbeat zrestartuj powiązanego workera, aby otrzymał zmienne kanału raportowania.

### Niezmienne wydania {#immutable-releases}

Operator może dodać kontrolę gotowości HTTP bez edytowania zainstalowanego wydania. W pliku `~/.omnitron/config.json` na węźle pole `applicationReadiness` mapuje dokładne, kwalifikowane nazwy aplikacji na ten sam kontrakt sondy. Na przykład:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Połącz to pole z istniejącą konfiguracją demona; nie zastępuj pozostałych ustawień. Kontrolowany restart demona aktywuje zmianę. Symbole wieloznaczne i wstrzykiwanie sond heartbeat są odrzucane. Jest to rozwiązanie zapasowe na wypadek, gdy aplikacja nie ma własnej deklaracji gotowości; deklaracja dostarczona przez aplikację ma pierwszeństwo. Natywna kontrola zdrowia domenowego jest zawsze zachowywana. Nowe wydanie aplikacji powinno deklarować własny kontrakt, co pozwoli usunąć to zapasowe ustawienie operatorskie podczas standardowego wdrożenia.

## Stan kontenerów i docelowy stan stosu {#container-state-and-stack-intent}

Wskaźnik Docker odczytuje dane z Dockera oraz lokalnego rejestru stosów. Kontenery włączonego lub działającego lokalnego stosu są wymagane: brakujące albo zatrzymane kontenery powodują niepowodzenie kontroli stanu. Kontrole zdrowia w stanie nieprawidłowym (unhealthy) lub uruchamiania (starting) pozostają widoczne. Poprawnie zatrzymany kontener znanego, wyłączonego lokalnego stosu jest raportowany jako celowo nieaktywny; jego stary, nieudany wynik kontroli zdrowia nie jest traktowany jako bieżąca awaria. Ten mechanizm nigdy nie uruchamia, nie usuwa ani nie odtwarza kontenerów. Zatrzymany kontener pominięty w **bieżącej inwentaryzacji reconcilera** swojego aktywnego stosu jest raportowany jako wycofany. Zgodna nazwa stosu jako taka nie wystarcza do potwierdzenia wycofania. Wycofany kontener, który wciąż działa, pozostaje ostrzeżeniem, a brakujące wymagane kontenery nadal powodują błąd.

Nieznane przypisanie własności jest ostrzeżeniem, a nie dowodem na to, że kontener jest zbędny. Niezaładowana konfiguracja, niezarejestrowane stosy oraz błędy odczytu stanu docelowego pozostają jawnie sygnalizowane. Przed zmianą zamierzonego stanu sprawdź konfigurację projektu, sposób uruchamiania stosu i logi kontenerów. Niedostępność Dockera powoduje błąd wskaźnika nawet wtedy, gdy buforowany stan reconcilera deklarował gotowość. Wszystkie jednoczesne przyczyny awarii są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że nadzorowany proces jest uruchomiony. Worker z działającą pętlą zdarzeń wciąż może nie być w stanie zatwierdzać danych ani ukończyć swojej operacji biznesowej.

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

Wskaż nazwę wadliwej zależności lub strumienia. Uwzględnij stabilny kod błędu, zaobserwowany stan, wpływ na usługę oraz następną przydatną kontrolę. Zwróć te informacje w `checks[].message`; prywatny obiekt `details` nie jest przekazywany jako kontrole diagnostyczne. Demon dodaje prefiksy z nazwą aplikacji lub procesu i przekazuje te komunikaty do `omnitron health <app>` oraz do widoku stanu aplikacji w Console.

- Weryfikuj pomyślnie ukończoną pracę i jej świeżość, a nie wyłącznie łączność. Redis może odpowiadać na `PING`, jednocześnie odrzucając zapisy błędem OOM; kolektor może odbierać zdarzenia, nie zatwierdzając żadnego z nich.
- Uwzględnij każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle i nieczytelne odpowiedzi nie mogą być uznawane za prawidłowe z powodu pustej listy lub domyślnego statusu.
- Zachowuj werdykt awarii workera podczas adaptacji starszego formatu odpowiedzi zdrowotnej. Nie zmieniaj go na pozytywny tylko dlatego, że adapter nie potrafi ustalić przyczyny.
- Zapisuj przejścia do stanu awarii i powroty do sprawności przy użyciu ustrukturyzowanego loggera Titan. Dołączaj identyfikator zasobu i dowody, tłum niezmienione poprawne odczyty oraz unikaj sekretów i surowych ładunków (payload) żądań.
- Przywracaj prawidłowy stan dopiero po pomyślnym wykonaniu wymaganej pracy. Ponowne połączenie ze źródłem może pozostawić okno danych niekompletne przez kilka minut; zachowaj to wyjaśnienie, dopóki okno nie będzie użyteczne. Nie usuwaj dowodów awarii ani nie wymyślaj brakujących danych.

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne poza niezmiennymi artefaktami workera. Zweryfikuj przypięte artefakty przed aktywacją i po niej, a następnie zrestartuj wyłącznie dotkniętego workera. Przywracanie sprawności operacyjnej nie może po cichu tworzyć nowej implementacji pod istniejącym identyfikatorem eksperymentu.

## Nadzorowanie konserwacji za pomocą tego samego kontraktu zdrowia {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację w ekosystemie, gdy wymaga ona niezależnego cyklu życia. Użyj Titan Scheduler do obsługi interwałów, zapobiegania nakładaniu się wykonań oraz zamykania. Zwracaj nazwane kontrole poprzez `onHealthCheck`, aby CLI i Console raportowały identyczną politykę, ostatnią ukończoną próbę, dostępną pojemność zależności i działanie naprawcze. Wyłącznie wywołanie cyklu harmonogramu nie jest dowodem, że operacja zakończyła się powodzeniem.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga zarówno granicy wieku danych, jak i potwierdzenia przez każdą grupę konsumentów. Sprawdzaj pozycje grup i oczekujące wpisy atomowo wraz z usuwaniem; granica obliczona podczas poprzedniej obserwacji może być już nieaktualna. Odmów wykonania czyszczenia, gdy brakuje wymaganego konsumenta dziennika. Ograniczaj zakres pracy w jednym cyklu i ponawiaj próbę poprzez ponowne obliczenie granicy po utraconej odpowiedzi. Komponent konserwacyjny wielokrotnego użytku powinien domyślnie działać w trybie obserwacji; aktywne usuwanie ustawiaj jako jawną politykę wdrożeniową.

Odzyskiwanie pojemności musi pozostawać możliwe wtedy, gdy zwykłe zapisy są odrzucane. Przykładowo bezpośrednie przycinanie strumienia dołączone do `XADD` nie zwolni pamięci, gdy Redis odrzuci cały zapis błędem OOM. Przetestuj niezależne czyszczenie w warunkach tej rzeczywistej awarii, a także w obecności oczekujących wpisów, nieprzeczytanego backlogu, wielu konsumentów oraz utworzenia nowego konsumenta między obserwacją a wykonaniem. Wskaźnik pojemności musi odczytywać budżet zapisu i zachowywać stan awarii do momentu wznowienia użytecznej pracy.

Loguj przejścia stanu i zwięzłe podsumowania wykonanej pracy, a nie każde udane odpytanie. Prezentuj tryb wyłącznie obserwacyjny oraz zablokowane czyszczenie jako obniżoną gotowość (degraded) wraz z powodem zachowania danych. Utrzymuj konserwację oddzielnie od niezmiennych artefaktów aplikacji, gdy zmiana polityki operacyjnej nie może modyfikować zarejestrowanej implementacji eksperymentu. Udokumentuj również własne limity retencji producenta; strażnik konserwacji nie może obiecywać silniejszych gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` lub, w niezależnej aplikacji Titan, z `@omnitron-dev/titan/diagnostics`.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz opcjonalne działanie naprawcze.
- `DiagnosticEvent`: ustalenie diagnostyczne oraz `eventId`, znacznik czasu, źródło, stan zgłoszenia lub rozwiązania (raised/resolved) i opcjonalne identyfikatory korelacji lub zasobu.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie zakolejkowania lub duplikatu albo odrzuca wywołanie.
- `describeError`: ograniczone pod względem rozmiaru i odporne na cykle formatowanie zagnieżdżonych przyczyn, w tym `AggregateError` oraz kodów sterowników baz danych. `describeError(error, 0, sensitiveValues)` dodatkowo maskuje przekazane wartości poświadczeń przed przycięciem komunikatów lub zagnieżdżonych przyczyn; używaj go, gdy błąd procesu podrzędnego może zawierać poświadczenia jako argumenty pozycyjne.
- `sanitizeDiagnostic`: waliduje kontrakt, stosuje listę dozwolonych pól, maskuje typowe formy poświadczeń oraz ogranicza rozmiar tekstu i dowodów przed dostarczeniem.

Wysyłaj wyłącznie fakty operacyjne. Maskowanie poświadczeń jest warstwą obronną, a nie przyzwoleniem na dołączanie treści żądań, danych osobowych, literałów SQL ani dowolnych metadanych. Surowe ślady stosu, nagłówki i obiekty ładunku (payload) nie są przekazywane przez adapter.

## Opcjonalny adapter notyfikacji Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo wydzielone. Uniwersalny mostek korzysta ze skonfigurowanego transportu `titan-notifications`, jego kolejki, polityki ponawiania oraz DLQ. Nie tworzy konkurencyjnego silnika dostarczania i nie wysyła żadnych komunikatów do czasu jawnego podłączenia i wywołania.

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

Przed publikacją zarejestruj konsumenta. Komunikaty używają typu `operational.diagnostic` oraz metadanych `schemaVersion: 1`. Domyślnym kanałem jest `diagnostics.operational`; zdarzenia krytyczne i błędy żądają odpowiednio priorytetu urgent lub high. Deduplikacja opiera się na identyfikatorze zdarzenia i zmianie stanu w 24-godzinnym oknie transportowym. Podczas ponawiania używaj tego samego identyfikatora. Dostarczenie poza tym oknem może spowodować duplikaty, dlatego odbiorcy muszą pozostawać idempotentni. Potwierdzenie zakolejkowania oznacza wyłącznie przyjęcie przez brokera. O dalszym dostarczaniu decydują potwierdzenie ze strony konsumenta, ponowienia oraz obsługa DLQ; nie jest deklarowana gwarancja dostarczenia dokładnie raz (exactly-once) end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną publikację. Awaria jednego strumienia powoduje odrzucenie całego rozgłaszania (fan-out), nawet jeśli inne strumienie zaakceptowały wiadomość. Ponów próbę z tym samym identyfikatorem zdarzenia: potwierdzone strumienie zdeduplikują ponowienie, natomiast te, które wcześniej zawiodły, będą mogły je przyjąć. Awarie Redisa i nieprawidłowe potwierdzenia nigdy nie są traktowane jako duplikaty. Przyczyny błędów transportu są zachowywane z maskowaniem poświadczeń, także wtedy, gdy równolegle z publikacją zawiedzie obserwator błędów. Pozwala to istniejącemu trwałemu producentowi utrzymać oczekujący rekord do chwili potwierdzenia zdarzenia przez wszystkie pasujące strumienie.

Jawne klucze deduplikacji zachowują znaki interpunkcyjne dzięki kodowaniu procentowemu. Podczas aktualizacji klucze wcześniej modyfikowane przez zamianę na podkreślniki rozpoczynają nowe okno deduplikacji w brokerze. Idempotentność konsumenta musi obejmować ponowienia przekraczające tę granicę wdrożenia.

## Podłączenie istniejącego outboxa alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek (payload) z `monitoring.alertSink` na wspólny kontrakt. Wywołuj go z udostępnionej metody skonfigurowanej jako punkt docelowy alertów (alert sink). Zachowuje on stabilne identyfikatory między ponowieniami oraz tworzy osobne identyfikatory zdarzeń dla aktywacji (firing) i rozwiązania (resolved) alertu.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox alertów dostarcza obecnie przejścia alertów krytycznych do skonfigurowanych punktów docelowych (sinks). Ten adapter nie przekazuje automatycznie wszystkich linii logów ani ustaleń środowiska uruchomieniowego. Jego znacznik czasu rejestruje moment odebrania w adapterze; oryginalny identyfikator alertu pozostaje dostępny do korelacji. Routing do komunikatorów, poświadczenia, polityka odbiorców i eskalacja pozostają po stronie konsumenta i należy dodać je osobno.

## Lista kontrolna wstrzykiwania błędów {#failure-injection-checklist}

Przetestuj odmowę dostępu, niedostępną bazę danych, błąd wycofania transakcji
(rollback), brakującego konsumenta alertów, odrzuconą funkcję obsługi zdarzeń
oraz powrót do prawidłowego działania po każdym przejściowym błędzie. Sprawdź
pierwotną przyczynę, stan kondycji i kod wyjścia, a następnie upewnij się, że
ponowne próby nie powtarzają zatwierdzonych efektów.
[Gwarancje migracji](migrations.md) opisują granice transakcji i sum kontrolnych
stosowane we wszystkich warstwach frameworka.


## Wyczerpanie miejsca na dane i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest natychmiast zauważany i przechowywany przez
rezydującego właściciela wykonania. Nie zamienia się on w nieobsłużone
odrzucenie obietnicy (unhandled promise rejection). Migawki właściciela zgłaszają
oczekujące zapisy, liczbę nieudanych zapisów oraz bieżący błąd utrwalania;
wskaźnik `execution.state-persistence` udostępnia ten sam wynik w diagnostyce
kondycji w CLI i Console. Późniejsza udana **pełna** migawka lub wyczyszczenie
mogą przywrócić trwałość bieżącego stanu. Do tego czasu wymuszenie zapisu stanu
właściciela (flush) kończy się odrzuceniem, a czyste zamknięcie nie może zostać
poświadczone.

Wskaźnik kondycji `log-sinks` raportuje błędy docelowych miejsc zapisu
w backendzie oraz luki w bajtach. Wskaźnik `execution.log-sinks` zgłasza
analogiczne dane od rezydującego właściciela. Sprawne dzienniki nadal przyjmują
wpisy, gdy inne miejsce docelowe jest zapełnione. Późniejsze udane zapisy nie
wymazują wcześniejszych niepotwierdzonych ani utraconych bajtów, a treść
niestandardowych błędów transportu nie jest umieszczana w odpowiedzi dotyczącej
kondycji. Przed uznaniem historii zdarzeń za kompletną sprawdź pojemność miejsc
docelowych (sink) oraz zachowane dzienniki.

Zerowy kod wyjścia backendu nie stanowi samodzielnego dowodu celowego
zamknięcia platformy. Gdy właściciel przestanie działać, nadzorca (supervisor)
wymaga potwierdzenia `clean:true` zgodnego z zaobserwowanym PID właściciela
i bieżącym uruchomieniem hosta, zanim zakończy działanie jako zatrzymany.
Nieczyste, brakujące lub nieaktualne potwierdzenie utrzymuje proces guardian
w stanie zablokowania z powodem wymagającym uzgodnienia stanu (reconciliation);
nigdy nie uruchamia on kolejnego właściciela przy wciąż działających procesach
aplikacji. Jeśli zapis własnego pliku stanu nadzorcy nie powiedzie się, jego
prywatny status zachowuje w pamięci informację o tym błędzie utrwalania.
