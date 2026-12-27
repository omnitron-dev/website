---
id: "pl/omnitron/terminal"
slug: "/pl/docs/omnitron/terminal"
title: "Przestrzeń robocza SSH"
description: "Wiele kart SSH przez Xec, z przypiętymi kluczami hostów, autoryzacją na żywo oraz ograniczonymi sesjami współdzielonymi z CLI."
locale: "pl"
canonicalId: "omnitron/terminal"
canonicalSha256: "5e15ac964274292d"
---

# Przestrzeń robocza SSH {#ssh-workspace}

Otwórz **Przestrzeń roboczą SSH** z paska bocznego lub **SSH** na zarejestrowanym węźle. Każda karta tworzy niezależną interaktywną powłokę z użyciem tożsamości SSH skonfigurowanej dla danego węzła. Przestrzeń robocza obsługuje widok podzielony, wyszukiwanie w terminalu, sterowanie czcionką, kopiowanie zaznaczenia, lokalny tryb tylko do odczytu oraz podgląd przed wklejeniem podziałów wiersza lub znaków sterujących.

Usługa działa na węźle master z uwierzytelnianiem i audytem opartym na PostgreSQL. Właścicielem połączenia SSH jest demon. Dane uwierzytelniające pozostają na serwerze. Przeglądarka renderuje terminal za pomocą leniwie ładowanej biblioteki xterm.js; CLI korzysta z tej samej usługi RPC `OmnitronTerminal`. Xec odpowiada za uwierzytelnianie SSH, warstwę transportową protokołu oraz cykl życia kanału.

## Granica integracji {#integration-boundary}

Opublikowane Omnitron CLI korzysta z klienta `SSHClient` z pakietu `@xec-sh/ssh` należącego do Xec. [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/package.json) deklaruje wersję `^0.13.10` zarówno dla pakietu SSH, jak i podstawowego pakietu Xec. [Lista kontrolna wydania](./release-readiness.md) wyjaśnia, jak zakwalifikować aktualizację środowiska uruchomieniowego przed jej aktywacją na kontrolerze.

Sterownik terminala korzysta z interfejsów API współdzielonego klienta: sondowania klucza hosta, `connect` oraz `requestShell`. Jego referencja połączenia udostępnia zdarzenia cyklu życia; wykonywanie operacji na surowym transporcie pozostaje prywatne. Kontrakty kanału SSH i SFTP należą do `@xec-sh/ssh`. Omnitron odpowiada za autoryzację sesji, wybór celu, rozmiar PTY, sekwencjonowanie wejścia oraz buforowanie wyjścia. Nie dodaje drugiego klienta protokołu ani nie duplikuje uwierzytelniania i cyklu życia żądań Xec.

Zautomatyzowane polecenia i wysyłanie plików korzystają z adaptera wykonania Xec Core. Przesyłanie zbiorcze ma własny silnik, dzięki czemu zakończenie transferu nie może zamknąć połączeń sterujących. Tunele mesh utrzymują dzierżawy w puli pakietu SSH: limity bezczynności ani czasu życia nie mogą zamknąć połączenia z aktywną dzierżawą. Po zamknięciu ostatniego tunelu wznawiane jest normalne zwalnianie zasobów. Niepowodzenie zamknięcia tunelu jest zwracane do jego właściciela i nie jest zgłaszane jako pomyślne czyszczenie. Interaktywne sesje terminala zachowują własne limity opisane poniżej zamiast dziedziczyć politykę bezczynności puli automatyzacji.

## Praca z kartami {#working-with-tabs}

Ścieżka nawigacyjna identyfikuje przestrzeń roboczą bez powielania tytułu strony. Selektor węzła oraz **Nowa karta SSH** pozostają widoczne; menu **Akcje przestrzeni roboczej** zawiera weryfikację klucza hosta, odpowiadające polecenie CLI oraz dziennik audytu.

Przełącznik układu domyślnie wskazuje **1 panel**: wyświetlana jest tylko wybrana karta. Wybranie opcji **2 panele** jawnie włącza widok podzielony, pokazując wybraną kartę oraz inną otwartą sesję. Każdy panel jest oznaczony swoją stałą nazwą karty. Przestrzeń robocza dzieli dostępne miejsce między obie sesje: obok siebie, gdy obszar zawartości ma co najmniej 960 px szerokości, w przeciwnym razie jedna nad drugą. Oba panele pozostają w granicach okna. Zamknięcie kart do jednej resetuje układ do jednego panelu. Historia przewijania przewija się niezależnie w każdym terminalu, a zmiana rozmiaru okna lub paska bocznego aktualizuje zdalne wymiary PTY. Karty pozostają połączone podczas nawigacji po Console, w tym za pomocą ścieżki nawigacyjnej.

Każdy panel udostępnia tryb wprowadzania, wyszukiwanie oraz menu **Akcje terminala**. Tryb **READ** wyłącza lokalne wprowadzanie z klawiatury i wklejanie; nie zmienia uprawnień zdalnego konta. Wyszukiwanie otwiera się ikoną lupy lub skrótem **Ctrl/⌘ + Shift + F**. Użyj **Enter**, aby przejść do następnego dopasowania, **Shift + Enter** dla poprzedniego oraz **Escape**, aby wrócić do powłoki. Menu akcji udostępnia kopiowanie zaznaczenia oraz rozmiary tekstu od 10 do 24 px, z resetem do 14 px. Każda karta ma własny przycisk zamykania. Klawisz **Delete** na aktywnej karcie wywołuje tę samą akcję. Działająca sesja wymaga potwierdzenia wskazującego jej cel, nawet gdy karta jest nieaktywna. Sesja już zgłoszona jako zamknięta jest usuwana lokalnie bez ponownego potwierdzenia ani wywołania RPC. Jeśli powłoka zakończy działanie w trakcie otwartego okna potwierdzenia, oczekująca akcja staje się lokalnym usunięciem karty. Zamknięcie aktywnej karty wybiera sąsiednią kartę; zamknięcie ostatniej karty przenosi fokus na przycisk **Nowa karta SSH**. Numery kart pozostają stałe po usunięciu innej karty.

## Informacje zwrotne o połączeniu i zamykaniu {#connection-and-closure-feedback}

**Nowa karta SSH** natychmiast tworzy kartę oczekującą. Wyświetla nazwę węzła oraz tożsamość SSH, pokazuje czas oczekiwania i pozostaje responsywna, gdy demon otwiera powłokę. Nie ma tu sztucznego paska postępu w procentach ani wymyślonych etapów uzgadniania. Przełączenie na inną kartę zachowuje ten wybór po nawiązaniu nowego połączenia. Zduplikowane żądania otwarcia są blokowane do czasu zakończenia próby.

Odrzucone połączenie wyświetla przyczynę na swojej karcie i oferuje przycisk **Ponów połączenie**. Przekroczenie limitu czasu transportu wyświetla natomiast status **niepotwierdzone**: zdalna operacja mogła mimo to zostać wykonana. Nieprzyłączone powłoki podlegają limitowi czasu rozłączenia klienta w demonie; nieudane żądanie z przeglądarki nie jest dowodem zamknięcia. Niepowodzenie wykrywania węzła lub polityki ma osobną opcję ponowienia i nie pozostawia trwałego stanu ładowania.

Zamknięte panele zachowują bufor przewijania, powód zakończenia oraz kod wyjścia, jeśli są dostępne. Po błędzie odczytu lub zapisu wprowadzanie jest natychmiast zatrzymywane, a Console żąda zamknięcia. Sesja jest wyświetlana jako **Stan nieznany** do czasu potwierdzenia tego zamknięcia. Nieudane ręczne zamknięcie zachowuje kartę oraz okno potwierdzenia z widoczną przyczyną i opcją ponowienia. Pomyślne zamknięcie usuwa kartę. Tryb tylko do odczytu nie nadpisuje stanu zamkniętej sesji ani niedostępnego połączenia.

## Weryfikacja hosta przed połączeniem {#verify-the-host-before-connecting}

1. Zarejestruj węzeł wraz z jego nazwą hosta SSH, portem, użytkownikiem i danymi uwierzytelniającymi za pomocą [poleceń węzłów](./cli.md#nodes-infrastructure-machines).
2. Otwórz **Akcje przestrzeni roboczej** (wielokropek obok selektora węzła), a następnie wybierz **Zweryfikuj klucz hosta**. Demon odczytuje klucz serwera podczas uzgadniania bez uwierzytelniania.
3. Porównaj odcisk palca SHA256 z niezależnym, zaufanym źródłem, takim jak konsola provisioningu hosta. W przypadku hosta OpenSSH administrator może uruchomić:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Wprowadź zweryfikowany odcisk palca, aby zapisać zaufanie, a następnie wybierz **Nowa karta SSH**.

Zaobserwowany odcisk palca nie stanowi dowodu tożsamości hosta. Weryfikacja nie może polegać na skopiowaniu klucza z tego samego niezaufanego połączenia sieciowego. Zastąpienie przypięcia wykorzystuje poprzednie przypięcie jako warunek compare-and-swap i zamyka sesje dla tego węzła. Przypięcie dotyczy zarejestrowanego hosta, portu i nazwy użytkownika; zmiana któregokolwiek z tych parametrów wymaga ponownej weryfikacji.

Ten sam zarejestrowany odcisk palca chroni zautomatyzowane polecenia, przesyłanie plików oraz tunelowanie mesh. Dla nieprzypiętego celu automatyzacji Xec może użyć istniejącego zaufanego wpisu `known_hosts` na kontrolerze. Sesje interaktywne wymagają zweryfikowanego przypięcia rejestracji. Stos wybierający inne konto SSH lub inny port musi dostarczyć własne dane uwierzytelniające.

Podczas zmiany zarejestrowanego hosta, portu SSH lub konta należy w tej samej aktualizacji podać lub jawnie wyczyścić dane uwierzytelniające. Jeśli zapisanie nowych danych uwierzytelniających się nie powiedzie, zastępcza rejestracja pozostaje bez aktywnych danych uwierzytelniających. Ponów aktualizację tej rejestracji i zweryfikuj odcisk palca hosta przed użyciem. Wysłane już zdalne polecenie może nadal się zakończyć po zmianie zaufania.

Przypięcia są przechowywane w magazynie stanu SQLite demona. Otwarcie terminala wymaga dokładnego dopasowania przypięcia przed uwierzytelnieniem. Sondowanie klucza hosta oraz otwieranie terminala korzystają z ograniczonego cyklu życia połączenia i żądania powłoki w Xec. Pule adapterów SSH utrzymują oddzielne polityki kluczy hostów i zachowują je podczas ponownego łączenia.

## Równoważny przepływ pracy w CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Selektor węzła akceptuje zarejestrowaną nazwę lub identyfikator. `Ctrl+]` zamyka terminal CLI i przywraca lokalne ustawienia terminala. Opcja **Kopiuj polecenie CLI** w Console generuje to samo polecenie węzła.

Wyświetlanie listy i zamykanie terminali jest ograniczone do tożsamości właściciela wywołującego operację. Lokalne sesje CLI należą do lokalnej tożsamości demona autoryzowanej przez system operacyjny; sesje przeglądarkowe należą do konta użytkownika i jego konkretnej uwierzytelnionej sesji. Inne logowanie w przeglądarce, nawet na to samo konto, nie może odczytywać ani kontrolować istniejącego terminala.

## Czas życia i limity sesji {#session-lifetime-and-limits}

| Ustawienie | Wartość domyślna |
| --- | --- |
| Włączone | `true` na węźle master |
| Aktywne sesje w całym demonie | 32 |
| Aktywne sesje na właściciela | 8 |
| Bezczynność bez danych wejściowych | 15 minut |
| Bezwzględny czas życia | 8 godzin |
| Brak odczytów wyjścia ze strony klienta | 90 sekund |
| Buforowane wyjście serwera na sesję | 256 KiB |
| Maksymalny odczyt wyjścia | 64 KiB |
| Maksymalne wejście na RPC | 8 KiB |
| Przechowywanie zamkniętej sesji | 60 sekund |

Skonfiguruj politykę w konfiguracji demona:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Liczby muszą być dodatnimi liczbami całkowitymi; obsługiwane górne granice to 128 dla całego demona i 32 na właściciela. `enabled: false` wyłącza tworzenie terminali. Zbuduj i uruchom ponownie demona, aby zastosować nowy kod backendu lub konfigurację startową; sama przebudowa frontendu nie rejestruje nowych usług RPC.

Wyjście przesyłane jest jako bajty base64 z bezwzględnym kursorem bajtowym, z zachowaniem granic UTF-8 oraz protokołów terminala. Wolny czytelnik otrzymuje jawną liczbę odrzuconych bajtów. `hasMore` pozwala klientowi opróżnić buforowane wyjście po zamknięciu powłoki. Dane wejściowe są sekwencjonowane i deduplikowane; niejednoznaczny błąd zapisu zamyka sesję zamiast ponawiać wykonanie polecenia.

Zamykanie sesji jest idempotentne po wygaśnięciu jej buforowanego stanu na serwerze, dzięki czemu starą kartę nadal można usunąć. Operacja ta nadal wymaga aktualnych uprawnień administratora. Aktywna sesja należąca do innego logowania pozostaje niedostępna.

## Autoryzacja i audyt {#authorization-and-audit}

SSH wymaga roli administratora oraz aktualnej sesji użytkownika albo zaufanej lokalnej tożsamości gniazda Unix. Maszynowa rola `service_role` nie może otworzyć interaktywnego terminala. Demon ponownie sprawdza autoryzację i własność przy każdym wywołaniu metody; jego dwusekundowy cykl porządkujący zamyka również unieważnione sesje, usunięte cele oraz wygasłe powłoki.

Zaufanie hostowi oraz otwarcie terminala wymagają zapisu do audytu przed kontynuacją. Audyt rejestruje tożsamość celu, własność oraz zdarzenia cyklu życia. Celowo nie zapisuje poleceń, wyjścia terminala, haseł ani materiału kluczy. Użyj **Audyt** lub `omnitron audit --resource terminal`. Audyt czasu życia sesji nie jest transkrypcją powłoki.

Poza interfejsem loopback używaj protokołu HTTPS. Biblioteka xterm.js działa bez automatycznego otwierania adresów URL ani zapisów do schowka przez OSC 52. Wklejanie tekstu wielowierszowego lub zawierającego znaki sterujące wymaga zatwierdzenia. Opcja **Tylko do odczytu** wyłącza wprowadzanie danych w danym panelu; jest to lokalny mechanizm użyteczności, a nie osobne uprawnienie po stronie serwera. Zdalna powłoka nadal posiada pełne uprawnienia systemowe zarejestrowanego użytkownika SSH.

## Co jest zachowywane {#what-persists}

Karty oraz ich wyjście przetrwają nawigację wewnątrz bieżącej sesji Console. Nie przetrwają jednak przeładowania przeglądarki ani restartu demona. Zamknięcie przeglądarki kończy sesję po upływie limitu czasu rozłączenia. Żadne polecenia nie są automatycznie odtwarzane, a żadna powłoka nie jest automatycznie ponownie dołączana. Użyj zdalnego multipleksera terminala, jeśli samo zadanie musi przetrwać dłużej niż połączenie.

Ta przestrzeń robocza zapewnia interaktywne powłoki PTY. Przesyłanie plików, konfiguracja hosta przesiadkowego (jump-host), przekazywanie agenta SSH, współdzielone sesje oraz trwałe nagrywanie sesji nie są tu udostępnione. Wymagają one osobnego projektu uprawnień i cyklu życia przed ich dodaniem.

Zobacz także [Dostęp do Console](./access.md), [wytyczne bezpieczeństwa Xterm](https://xtermjs.org/docs/guides/security/) oraz [inspekcję odcisków palców OpenSSH](https://man.openbsd.org/ssh-keygen.1).
