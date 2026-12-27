---
id: "pl/omnitron/access"
slug: "/pl/docs/omnitron/access"
title: "Dostęp do Console"
description: "Role użytkowników, efektywne uprawnienia RPC, administracja kontami i unieważnianie sesji współdzielone przez Console i CLI."
locale: "pl"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Dostęp do Console {#console-access}

Strona **Access** (`/access`) wyświetla uprawnienia bieżącego konta. Administratorzy mogą tworzyć konta, zmieniać role i unieważniać sesje. Polecenie `omnitron access` wywołuje tę samą usługę `OmnitronAccess`. Usługa działa na węźle master z bazą PostgreSQL oraz usługą audytu.

## Jedna polityka dla wszystkich interfejsów {#one-policy-across-interfaces}

Demon publikuje metody z metadanymi Titan `@Public({ auth: … })`. Metoda `OmnitronAccess.describe()` odczytuje te metadane z usług faktycznie zarejestrowanych w Netron i ocenia je za pomocą walidatora dostępu oraz menedżera autoryzacji Titan. Przeglądarka otrzymuje katalog możliwości `service.method`; nie utrzymuje drugiej macierzy mapującej role na akcje.

| Rola | Przeznaczenie | Przykłady |
| --- | --- | --- |
| `viewer` | Obserwacja infrastruktury | Status, logi, metryki, stan zdrowia i historia wdrożeń |
| `operator` | Obsługa aplikacji | Odczyty roli viewer oraz cykl życia, wdrożenia i dozwolone operacje na węzłach |
| `admin` | Administracja płaszczyzną sterowania | Akcje operatora oraz konta, konfiguracja, sekrety, terminale SSH i automatyzacja dowolnego kodu |

Odczyt śladów (`getTrace`, `queryTraces`, `getServiceMap`) jest dostępny dla roli viewer.
Przesyłanie śladów (`ingestSpan`, `ingestBatch`) zapisuje dane monitoringu i wymaga roli
`operator` lub `admin`; dostęp viewer nie obejmuje przesyłania telemetrii.
Te metody RPC nie przyznają domyślnie dostępu tożsamościom maszynowym.

Są to istniejące role demona, zdefiniowane w `@omnitron-dev/access/roles`. Dokładne uprawnienia wynikają z definicji poszczególnych metod RPC, a nie z tego podsumowania. `service_role` jest odrębną tożsamością maszynową i nie może zostać przypisana do konta użytkownika.

Wąski punkt wejścia `@omnitron-dev/prism/auth` biblioteki Prism dostarcza strażników (guards) bez importowania formularzy ani układów uwierzytelniania. Console kontroluje nawigację, wejście na strony, kontrolki mutacji oraz okna dialogowe na podstawie tego katalogu. Gdy karta jest widoczna, odświeża się co 15 sekund; nieudane odświeżenie czyści efektywne uprawnienia do czasu pomyślnej weryfikacji. Zmiana roli jest egzekwowana przez serwer niezależnie od tego interwału odświeżania.

Uprawnienie w katalogu opisuje regułę na poziomie metody. Podczas wywołania nadal obowiązują własność zasobu, aktywność sesji oraz pozostałe sprawdzenia. Dynamiczne polityki wymagające argumentów wywołania są oznaczane jako **Conditional**, a interfejs UI nie przyznaje ich spekulatywnie. Ukryta kontrolka nigdy nie zastępuje autoryzacji po stronie serwera.

## Zarządzanie kontami {#manage-accounts}

W sekcji **Access → Console accounts** utwórz nazwane konto o najniższej odpowiedniej roli. Domyślnie tworzone konto otrzymuje rolę viewer. Nazwy użytkowników mogą zawierać 1–128 liter, cyfr oraz znaków `. _ @ + -`, zaczynając się od litery lub cyfry. Hasło początkowe oraz późniejsze zmiany hasła podlegają tej samej walidacji: co najmniej 15 znaków Unicode i maksymalnie 256 bajtów UTF-8. Sekrety nigdy nie są dołączane do list kont ani szczegółów audytu.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

W terminalu opcja `--password-stdin` otwiera ukryty monit o hasło. Potok jest odczytywany aż do EOF. Nie umieszczaj hasła w argumentach powłoki ani w skryptach zapisanych w repozytorium. Tworzenie konta w przeglądarce wymaga HTTPS, z wyjątkiem adresu loopback na potrzeby lokalnego developmentu.

Listy kont zawierają maksymalnie 100 wpisów oraz kursor kontynuacji. Użyj `omnitron access users --after <id>`, aby pobrać następną stronę. Obsługiwana jest globalna flaga `--json`.

### Równoległe logowania {#concurrent-sign-ins}

Nieudane próby weryfikacji hasła dla tego samego konta kumulują się w PostgreSQL nawet wtedy, gdy kilka żądań dociera równocześnie. Po zablokowaniu konto odrzuca nowe logowania aż do zapisanego terminu wygaśnięcia blokady. Pomyślne logowanie ponownie sprawdza bieżący rekord hasła, blokadę i rolę, a następnie w jednej transakcji tworzy sesję i zeruje licznik. Błąd bazy danych wycofuje oba zapisy. Ta sama polityka obowiązuje niezależnie od tego, czy żądanie Console dociera do usługi przez HTTP, czy przez WebSocket.

## Zmiana ról i unieważnianie sesji {#change-roles-and-revoke-sessions}

Sprawdź najpierw bieżącą rolę, a następnie podaj ją jako oczekiwaną poprzednią wartość:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Zmiany ról są serializowane w PostgreSQL i ponownie weryfikują aktora wewnątrz transakcji. Nieaktualna oczekiwana rola kończy się błędem zamiast nadpisać zmianę innego administratora. Ostatniego administratora nie można zdegradować. Administrator będący człowiekiem nie może zmienić własnej roli; użyj do tego innego administratora. Lokalne CLI dostępne wyłącznie dla właściciela zachowuje ścieżkę odzyskiwania autoryzowaną przez system operacyjny.

Zmiana roli usuwa sesje danego konta i w tej samej transakcji zapisuje zdarzenie `account.role.change`. Utworzenie konta zapisuje `account.create`; jawne unieważnienie zapisuje `account.sessions.revoke`. Jeśli zapis do dziennika audytu się nie powiedzie, transakcja jest wycofywana. Zdarzenia można przeglądać w **Audit** lub poleceniem `omnitron audit --resource account`.

Ślad audytowy rozróżnia wywołującego będącego człowiekiem lub lokalnym CLI (`user`), węzeł płaszczyzny sterowania (`service`) oraz autonomiczną pracę demona (`system`). Usługa zachowuje swój uwierzytelniony identyfikator podmiotu (subject ID); posiadanie identyfikatora nie czyni jej użytkownikiem-człowiekiem. Console i CLI wyświetlają rodzaj usługi obok tego identyfikatora. Istniejące wiersze audytu zachowują swój pierwotny materiał dowodowy i nie są wstecznie przemetkowywane.

Po zatwierdzeniu transakcji demon unieważnia buforowane tokeny i odbiera uprawnienia dopuszczonym połączeniom trwałym (persistent peers). Walidacja będąca już w trakcie nie może przywrócić buforowanego uprawnienia po unieważnieniu. SSH sprawdza aktywną sesję przy każdej operacji oraz podczas dwusekundowego cyklu kontroli życia sesji. Konto musi zalogować się ponownie, aby uzyskać nową rolę.

Każde uwierzytelnione wywołanie HTTP, WebSocket i TCP sprawdza również swoją dopuszczoną tożsamość. Tokeny JWT użytkowników wymagają aktywnej sesji na węźle master (`sid`); sama podpisana rola bez sesji nie wystarcza. Zmiana roli odrzuca istniejącego partnera połączenia zamiast modyfikować jego uprawnienia po przejściu bramki metody. Wygasły token JWT musi zostać odnowiony, nawet jeśli jego gniazdo pozostaje połączone. Awaria magazynu sesji zwraca `503 SESSION_STORE_UNAVAILABLE`, a nie fałszywe unieważnienie.

Subskrypcje zdarzeń ponownie sprawdzają uprawnienia przed każdym dostarczeniem. Każdy partner ma jedno wysyłanie w locie, maksymalnie 256 zdarzeń w kolejce i 1 MiB buforowanego ładunku; pojedyncze zdarzenie jest ograniczone do 256 KiB. Błąd autoryzacji, przekroczenie czasu dostarczenia lub przepełnienie zamyka strumień, dzięki czemu Console wznawia odpytywanie (polling). Jest to strumień powiadomień na żywo, a nie dziennik zdarzeń z możliwością odtwarzania; ponowne połączenie odświeża autorytatywny stan.

Unieważnienie kończy sesje; nie wyłącza konta ani nie zmienia jego hasła. Właściciel może zalogować się ponownie. Zmiana własnego hasła zachowuje bieżącą sesję wywołującego i unieważnia pozostałe. Wylogowanie również unieważnia buforowane uprawnienia dla danej sesji.

## Zakres i punkty rozszerzeń {#scope-and-extension-points}

Role Console regulują administrację infrastrukturą. Użytkownicy aplikacji, członkostwa w organizacjach oraz polityki specyficzne dla najemców (tenantów) należą do warstwy dostępu samej aplikacji; zobacz [Uwierzytelnianie i autoryzacja](../auth/index.md). Wybór projektu w Console filtruje przestrzeń roboczą i **nie** stanowi granicy bezpieczeństwa najemcy.

To wydanie obsługuje trzy stałe role demona. Nie dodaje edycji ról niestandardowych, uprawnień per projekt, zaproszeń, zawieszania kont, SSO, kluczy dostępu (passkeys) ani rejestracji MFA. Same pola drugiego składnika w bazie danych nie włączają tych przepływów. Takie funkcje należy dodawać poprzez wspólną politykę dostępu i autoryzację serwerową przed udostępnieniem kontrolek w Console.

## Aktywacja {#activation}

Zaktualizuj backend węzła master oraz Console jako jedno wydanie. Przed przełączeniem
serwowanego frontendu zweryfikuj `omnitron access show` względem zrestartowanego węzła master.
Starszy demon bez `OmnitronAccess` nie może dostarczyć katalogu uprawnień;
nowy interfejs UI odmawia wtedy dostępu zamiast wymyślać uprawnienia. Zobacz
[przepływ budowania Console](./console.md#production-build), aby dowiedzieć się, jak przygotować zasoby
do walidacji bez zastępowania działającego frontendu.

## Implementacja i walidacja {#implementation-and-validation}

Implementacja znajduje się w `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` oraz `webapp/src/auth/access.tsx`. Nowe metody publiczne pojawiają się automatycznie w katalogu; nowe akcje UI muszą korzystać ze swoich typowanych uprawnień RPC.

Testy integracyjne sprawdzają rzeczywiste transakcje PostgreSQL oraz autoryzację HTTP: granice ról, nieaktualne edycje, ochronę ostatniego administratora, wycofanie przy błędzie audytu oraz unieważnianie buforowanych tokenów. Osobny test regresyjny HTTP weryfikuje, że rola viewer może odczytywać ślady, ale nie może
przesyłać spanów ani paczek, a odrzucone wywołania nigdy nie docierają do kolektora.
Testy przeglądarkowe obejmują oczekujące uprawnienia, nieudane odświeżenie, zmiany kont i izolację roli viewer. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby poznać szczegóły własności i limitów specyficznych dla terminala.

## Automatyzacja i przyszli agenci {#automation-and-future-agents}

Metody potoków Xec wymagają roli `admin`, w tym odczyty definicji i historii uruchomień. Uruchomienie ponownie waliduje sesję użytkownika i wymaga trwałego wpisu intencji audytu (durable audit intent) oraz zweryfikowanej rewizji definicji. Uprawnienia operatora do cyklu życia aplikacji nie dają prawa do dowolnego wykonywania poleceń powłoki. Zobacz [Automatyzacja Xec](./automation.md).

Budowanie wydań podlega tej samej granicy: operatorzy budują kod zarejestrowanego projektu
z użyciem jego zadeklarowanych ustawień. Jawne źródło SDK lub niepuste nadpisanie
środowiska wymaga przed wykonaniem ponownej walidacji administratora oraz trwałego wpisu intencji audytu.
Oba mogą zmienić to, jaki kod wykonują narzędzia. Rekordy audytu zawierają wyłącznie
nazwy zmiennych środowiskowych, a nie ich wartości; unieważnienie sesji podczas zapisu audytu
uniemożliwia uruchomienie budowania.

Lokalny serwer MCP korzysta z administracyjnego gniazda Unix właściciela demona. Wybór narzędzi po stronie klienta agenta nie ogranicza tych bazowych uprawnień. Nie jest to tożsamość delegowana. Wbudowani agenci wymagają brokera, odizolowanych workerów oraz uprawnień o zakresie ograniczonym do zasobów, ocenianych przez tę samą warstwę dostępu; dokument [projekt agentów](./agents.md) opisuje tę granicę oraz testy akceptacyjne. Ta delegowana ścieżka nie jest jeszcze włączona.
