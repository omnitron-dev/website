---
id: "pl/omnitron/access"
slug: "/pl/docs/omnitron/access"
title: "Dostęp do Console"
description: "Role użytkowników, efektywne uprawnienia RPC, administracja kontami i unieważnianie sesji współdzielone przez Console i CLI."
locale: "pl"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Dostęp do Console {#console-access}

Strona **Access** (`/access`) wyświetla uprawnienia bieżącego konta. Administratorzy mogą tworzyć konta, zmieniać role oraz unieważniać sesje. Polecenie `omnitron access` wywołuje tę samą usługę `OmnitronAccess`. Usługa działa na węźle master z bazą PostgreSQL oraz usługą audytu.

## Jedna polityka we wszystkich interfejsach {#one-policy-across-interfaces}

Demon publikuje metody z metadanymi Titan `@Public({ auth: … })`. `OmnitronAccess.describe()` odczytuje te metadane z usług faktycznie zarejestrowanych w Netron i ocenia je za pomocą walidatora dostępu oraz menedżera autoryzacji Titan. Przeglądarka otrzymuje katalog możliwości `service.method`; nie utrzymuje drugiej macierzy mapującej role na akcje.

| Rola | Przeznaczenie | Przykłady |
| --- | --- | --- |
| `viewer` | Obserwacja infrastruktury | Status, logi, metryki, kondycja i historia wdrożeń |
| `operator` | Obsługa aplikacji | Odczyty dostępne dla roli viewer oraz cykl życia, wdrażanie i dozwolone operacje na węzłach |
| `admin` | Administracja płaszczyzną sterowania | Akcje operatora oraz konta, konfiguracja, sekrety, terminale SSH i automatyzacja z dowolnym kodem |

Odczyty śladów (`getTrace`, `queryTraces`, `getServiceMap`) są dozwolone dla roli viewer.
Przesyłanie śladów (`ingestSpan`, `ingestBatch`) zapisuje dane monitoringu i wymaga
roli `operator` lub `admin`; dostęp viewer nie obejmuje przesyłania telemetrii.
Te metody RPC nie przyznają niejawnie dostępu tożsamościom maszynowym.

Są to istniejące role demona, zdefiniowane przez `@omnitron-dev/access/roles`. Dokładne uprawnienia wynikają z poszczególnych metod RPC, a nie z tego podsumowania. `service_role` jest odrębną tożsamością maszynową i nie można jej przypisać do konta człowieka.

Wąski punkt wejścia `@omnitron-dev/prism/auth` w Prism dostarcza strażników (guards) bez importowania formularzy ani układów uwierzytelniania. Console kontroluje nawigację, dostęp do stron, elementy modyfikujące dane oraz okna dialogowe za pomocą tego katalogu. Odświeża go co 15 sekund, gdy karta jest widoczna; nieudane odświeżenie czyści efektywne uprawnienia do czasu pomyślnej weryfikacji. Zmiana roli jest egzekwowana przez serwer niezależnie od tego interwału odświeżania.

Uprawnienie w katalogu opisuje regułę na poziomie metody. Podczas wywołania nadal obowiązują reguły własności zasobów, aktywne sesje i inne mechanizmy sprawdzające. Dynamiczne polityki wymagające argumentów wywołania są oznaczone jako **Conditional**, a interfejs użytkownika nie przyznaje ich spekulacyjnie. Ukryty element sterujący nigdy nie zastępuje autoryzacji po stronie serwera.

## Zarządzanie kontami {#manage-accounts}

W sekcji **Access → Console accounts** utwórz nazwane konto o najmniej uprzywilejowanej odpowiedniej roli. Domyślnie podczas tworzenia przypisywana jest rola viewer. Nazwy użytkowników mogą zawierać od 1 do 128 liter, cyfr oraz znaków `. _ @ + -`, zaczynając od litery lub cyfry. Hasło początkowe i późniejsze zmiany hasła podlegają tej samej walidacji: co najmniej 15 znaków Unicode i maksymalnie 256 bajtów UTF-8. Sekrety nigdy nie są dołączane do list kont ani szczegółów audytu.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

W terminalu flaga `--password-stdin` otwiera ukryty monit o hasło. Potok jest czytany do znaku EOF. Nie umieszczaj hasła w argumentach powłoki ani w skryptach zapisywanych w repozytorium. Tworzenie konta w przeglądarce wymaga protokołu HTTPS, z wyjątkiem adresu loopback na potrzeby lokalnego developmentu.

Listy kont zawierają maksymalnie 100 wpisów oraz kursor kontynuacji. Użyj `omnitron access users --after <id>`, aby pobrać następną stronę. Obsługiwana jest globalna flaga `--json`.

### Współbieżne logowania {#concurrent-sign-ins}

Nieudane próby weryfikacji hasła dla tego samego konta kumulują się w bazie PostgreSQL, nawet gdy kilka żądań nadejdzie równocześnie. Po zablokowaniu konto odrzuca nowe próby logowania do momentu upłynięcia zapisanego czasu blokady. Pomyślne logowanie ponownie sprawdza bieżący rekord hasła, blokadę i rolę, a następnie w jednej transakcji tworzy sesję i resetuje licznik. Błąd bazy danych wycofuje oba zapisy. Ta sama polityka obowiązuje niezależnie od tego, czy żądanie z Console dociera do usługi przez HTTP, czy przez WebSocket.

## Zmiana ról i unieważnianie sesji {#change-roles-and-revoke-sessions}

Najpierw sprawdź bieżącą rolę, a następnie prześlij ją jako oczekiwaną poprzednią wartość:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Zmiany ról są serializowane w bazie PostgreSQL i ponownie weryfikują aktora wewnątrz transakcji. Nieaktualna oczekiwana rola kończy się błędem zamiast nadpisania zmiany innego administratora. Ostatni administrator nie może zostać zdegradowany. Administrator będący człowiekiem nie może zmienić własnej roli; użyj innego administratora. Lokalne CLI przeznaczone wyłącznie dla właściciela zachowuje ścieżkę odzyskiwania autoryzowaną przez system operacyjny.

Zmiana roli usuwa sesje tego konta i w tej samej transakcji rejestruje zdarzenie `account.role.change`. Utworzenie konta rejestruje `account.create`; jawne unieważnienie rejestruje `account.sessions.revoke`. Jeśli zapis audytu się nie powiedzie, transakcja jest wycofywana. Zdarzenia można odczytać w sekcji **Audit** lub poleceniem `omnitron audit --resource account`.

Dziennik audytu rozróżnia wywołującego będącego człowiekiem lub lokalnym CLI (`user`), partnera płaszczyzny sterowania (`service`) oraz autonomiczną pracę demona (`system`). Usługa zachowuje swój uwierzytelniony identyfikator podmiotu; posiadanie identyfikatora nie czyni jej człowiekiem. Console i CLI wyświetlają rodzaj usługi obok tego identyfikatora. Istniejące wiersze audytu zachowują swój pierwotny materiał dowodowy i nie są wstecznie przeetykietowywane.

Po zatwierdzeniu transakcji demon unieważnia buforowane tokeny i odbiera uprawnienia dopuszczonym połączeniom stałym. Trwająca już walidacja nie może przywrócić uprawnienia z pamięci podręcznej po jego unieważnieniu. SSH sprawdza aktywną sesję przy każdej operacji oraz podczas dwusekundowego cyklu przeglądu cyklu życia. Konto musi zalogować się ponownie, aby uzyskać nową rolę.

Każde uwierzytelnione wywołanie HTTP, WebSocket i TCP sprawdza również swoją dopuszczoną tożsamość. Ludzkie tokeny JWT wymagają aktywnej sesji na węźle master (`sid`); sam podpisany token z rolą bez sesji jest niewystarczający. Zmiana roli odrzuca istniejącego partnera zamiast zmieniać jego uprawnienia po przejściu bramki metody. Wygasły token JWT musi zostać odnowiony, nawet jeśli jego gniazdo pozostaje połączone. Awaria magazynu sesji zwraca `503 SESSION_STORE_UNAVAILABLE`, a nie fałszywe unieważnienie.

Subskrypcje zdarzeń ponownie weryfikują uprawnienia przed każdym dostarczeniem. Każdy partner ma jedną wysyłkę w toku, maksymalnie 256 zdarzeń w kolejce i 1 MiB danych w kolejce; pojedyncze zdarzenie jest ograniczone do 256 KiB. Błąd autoryzacji, przekroczenie limitu czasu dostarczenia lub przepełnienie zamyka strumień, dzięki czemu Console wznawia odpytywanie. Jest to strumień powiadomień na żywo, a nie odtwarzalny dziennik zdarzeń; ponowne połączenie odświeża autorytatywny stan.

Unieważnienie kończy sesje; nie wyłącza konta ani nie zmienia jego hasła. Właściciel może zalogować się ponownie. Zmiana własnego hasła zachowuje sesję wywołującego i unieważnia pozostałe. Wylogowanie również unieważnia buforowane uprawnienia dla danej sesji.

## Zakres i punkty rozszerzeń {#scope-and-extension-points}

Role Console regulują administrację infrastrukturą. Użytkownicy aplikacji, członkostwa w organizacjach i polityki specyficzne dla dzierżawców należą do warstwy dostępu aplikacji; zobacz [Uwierzytelnianie i autoryzacja](../auth/index.md). Wybór projektu w Console filtruje obszar roboczy i **nie** jest granicą bezpieczeństwa między dzierżawcami.

To wydanie zarządza trzema stałymi rolami demona. Nie dodaje edycji ról niestandardowych, uprawnień na poziomie projektu, zaproszeń, zawieszania kont, SSO, ogólnych kluczy passkey do logowania użytkowników w Console ani rejestracji MFA (odzyskiwanie dostępu właściciela instalacji korzysta z osobnej procedury rejestracji klucza passkey pod adresem `/auth/owner-recovery/enroll`; zobacz [Odzyskiwanie dostępu właściciela instalacji](./auth-rbac.md#installation-owner-recovery)). Same pola drugiego składnika w bazie danych nie włączają tych przepływów. Takie funkcje należy najpierw dodać przez wspólną politykę dostępu i autoryzację po stronie serwera, zanim kontrolki zostaną udostępnione w Console.

## Aktywacja {#activation}

Zaktualizuj backend węzła master i Console jako jedno wydanie. Przed przełączeniem
serwowanego frontendu zweryfikuj `omnitron access show` względem zrestartowanego węzła master.
Starszy demon bez `OmnitronAccess` nie może dostarczyć katalogu uprawnień;
nowy interfejs użytkownika odmawia wtedy dostępu zamiast wymyślać uprawnienia. Zobacz
[Przepływ budowania Console](./console.md#production-build), aby dowiedzieć się, jak weryfikować zasoby
na środowisku przejściowym bez zastępowania działającego frontendu.

## Implementacja i walidacja {#implementation-and-validation}

Implementacja znajduje się w `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` oraz `webapp/src/auth/access.tsx`. Nowe metody publiczne pojawiają się w katalogu automatycznie; nowe akcje interfejsu użytkownika muszą używać swojego typowanego uprawnienia RPC.

Testy integracyjne sprawdzają rzeczywiste transakcje PostgreSQL oraz autoryzację HTTP: granice ról, nieaktualne edycje, ochronę ostatniego administratora, wycofywanie zmian przy błędzie audytu oraz unieważnianie buforowanych tokenów. Osobny test regresyjny HTTP weryfikuje, że użytkownicy z rolą viewer mogą odczytywać ślady, ale nie mogą
przesyłać spanów ani paczek, a odrzucone wywołania nigdy nie docierają do kolektora.
Testy w przeglądarce obejmują oczekujące uprawnienia, nieudane odświeżanie, zmiany kont i izolację roli viewer. Zobacz [Obszar roboczy SSH](./terminal.md), aby poznać zasady własności i limity specyficzne dla terminala.

## Automatyzacja i przyszli agenci {#automation-and-future-agents}

Metody potoków Xec wymagają roli `admin`, włącznie z odczytem definicji i historii uruchomień. Uruchomienie ponownie weryfikuje sesję człowieka i wymaga trwałej intencji audytowej oraz zweryfikowanej rewizji definicji. Uprawnienia operatora do cyklu życia aplikacji nie dają prawa do wykonywania dowolnych poleceń powłoki. Zobacz [Automatyzacja Xec](./automation.md).

Budowanie wydań podlega tej samej granicy: operatorzy budują zarejestrowany kod projektu
z użyciem jego zadeklarowanych ustawień. Jawne źródło SDK lub niepuste nadpisanie
zmiennych środowiskowych wymaga przed wykonaniem ponownej weryfikacji administratora i trwałej intencji audytowej.
Oba te czynniki mogą zmienić, jaki kod wykonują narzędzia. Wpisy audytu zawierają wyłącznie
nazwy zmiennych środowiskowych, bez ich wartości; unieważnienie podczas zapisu audytu
uniemożliwia uruchomienie budowania.

Lokalny serwer MCP korzysta z administracyjnego gniazda Unix należącego do właściciela demona. Wybór narzędzi w kliencie agenta nie ogranicza tych bazowych uprawnień. Nie jest to tożsamość delegowana. Wbudowani agenci wymagają brokera, izolowanych workerów oraz uprawnień ograniczonych do zasobów, ocenianych przez tę samą warstwę dostępu; [projekt agentów](./agents.md) opisuje tę granicę i testy akceptacyjne. Ta ścieżka delegowania nie jest jeszcze włączona.
