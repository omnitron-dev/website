---
id: "pl/omnitron/terminal"
slug: "/pl/docs/omnitron/terminal"
title: "Przestrzeń robocza SSH"
description: "Wiele kart SSH obsługiwanych przez Xec, z przypiętymi kluczami hostów, bieżącą autoryzacją i limitowanymi sesjami współdzielonymi z CLI."
locale: "pl"
canonicalId: "omnitron/terminal"
canonicalSha256: "704306056661b673"
---

# Przestrzeń robocza SSH {#ssh-workspace}

Otwórz **Przestrzeń robocza SSH** na pasku bocznym lub **SSH** w widoku zarejestrowanego węzła. Każda karta uruchamia niezależną interaktywną powłokę z użyciem tożsamości SSH skonfigurowanej dla danego węzła. Przestrzeń robocza obsługuje widok podzielony, wyszukiwanie w terminalu, kontrolki czcionki, kopiowanie zaznaczenia, lokalny tryb tylko do odczytu oraz podgląd przed wklejeniem znaków podziału wiersza lub znaków sterujących.

Usługa działa na węźle master z uwierzytelnianiem i audytem opartym na PostgreSQL. Demon jest właścicielem połączenia SSH, a poświadczenia pozostają na serwerze. Przeglądarka renderuje terminal za pomocą leniwie ładowanej biblioteki xterm.js; CLI korzysta z tej samej usługi RPC `OmnitronTerminal`. Xec odpowiada za uwierzytelnianie SSH, warstwę transportową protokołu oraz cykl życia kanału.

## Granica integracji {#integration-boundary}

Opublikowane CLI Omnitron używa klasy `SSHClient` z pakietu `@xec-sh/ssh` w ramach Xec. [Omnitron 0.4.41](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/package.json) deklaruje wersję `^0.13.10` zarówno dla pakietu SSH, jak i głównego pakietu Xec. [Lista kontrolna wydania](./release-readiness.md) wyjaśnia, jak zakwalifikować aktualizację środowiska uruchomieniowego przed jej aktywacją na kontrolerze.

Sterownik terminala korzysta z udostępnianych przez klienta interfejsów API do sondowania klucza hosta, `connect` oraz `requestShell`. Jego referencja połączenia udostępnia zdarzenia cyklu życia, natomiast bezpośrednie wykonywanie operacji transportowych pozostaje prywatne. Kontrakty kanału SSH i SFTP należą do `@xec-sh/ssh`. Omnitron zarządza autoryzacją sesji, wyborem celu, rozmiarem PTY, sekwencjonowaniem danych wejściowych oraz retencją danych wyjściowych. Nie dodaje drugiego klienta protokołu ani nie duplikuje cyklu uwierzytelniania i obsługi żądań z Xec.

Zautomatyzowane polecenia i wysyłanie plików korzystają z adaptera wykonawczego Xec Core. Masowe wysyłanie plików ma osobny silnik, dzięki czemu zamknięcie transferu nie może zamknąć połączeń sterujących. Tunele mesh utrzymują dzierżawy w puli pakietu SSH: limity bezczynności ani czasu życia nie mogą zamknąć połączenia z aktywną dzierżawą. Po zamknięciu ostatniego tunelu wznawiane jest standardowe odzyskiwanie połączeń. Nieudane zamknięcie tunelu jest zwracane do jego właściciela i nie jest raportowane jako pomyślne czyszczenie. Interaktywne sesje terminala stosują własne limity sesji opisane poniżej, zamiast dziedziczyć politykę bezczynności puli automatyzacji.

## Praca z kartami {#working-with-tabs}

Ścieżka nawigacyjna identyfikuje przestrzeń roboczą bez powielania tytułu strony. Selektor węzła i przycisk **Nowa karta SSH** pozostają widoczne; menu **Akcje przestrzeni roboczej** zawiera weryfikację klucza hosta, odpowiadające polecenie CLI oraz dziennik audytu.

Kontrolka układu domyślnie wskazuje **1 panel** — wyświetlana jest wyłącznie wybrana karta. Wybranie opcji **2 panele** jawnie włącza widok podzielony, pokazując wybraną kartę oraz powiązaną z nią drugą sesję. Przełączanie między dwoma widocznymi panelami zmienia aktywny wybór w ramach tej pary bez wciągania trzeciej karty; ustawienie fokusu na panelu pomocniczym płynnie go aktywuje, podczas gdy automatyczny fokus klawiatury przy montowaniu lub zmianie układu przejmuje wyłącznie panel główny albo pojedynczy. Każdy panel jest oznaczony swoją stałą nazwą karty. Przestrzeń robocza dzieli dostępne miejsce między dwie sesje: obok siebie, gdy obszar treści ma co najmniej 960 px szerokości, a w przeciwnym razie jedna pod drugą. Oba panele mieszczą się w oknie. Zamknięcie kart do jednej pozostałej resetuje układ do jednego panelu. Historia przewijania działa niezależnie w każdym terminalu, a zmiana rozmiaru okna lub paska bocznego aktualizuje wymiary zdalnego PTY. Karty pozostają połączone podczas korzystania z nawigacji Console, w tym ścieżki nawigacyjnej.

Każdy panel udostępnia tryb wprowadzania, wyszukiwanie oraz menu **Akcje terminala**. Tryb **READ** wyłącza lokalne wprowadzanie z klawiatury i wklejanie; nie zmienia uprawnień zdalnego konta. Wyszukiwanie otwiera się ikoną lupy lub skrótem **Ctrl/⌘ + Shift + F**. Użyj **Enter**, aby przejść do następnego dopasowania, **Shift + Enter** dla poprzedniego oraz **Escape**, aby wrócić do powłoki. Menu akcji udostępnia kopiowanie zaznaczenia oraz rozmiary tekstu od 10 do 24 px z opcją resetu do 14 px. Każda karta ma własny przycisk zamykania. Klawisz **Delete** na aktywnej fokusowo karcie wywołuje tę samą akcję. Działająca sesja wymaga potwierdzenia wskazującego jej cel, także wtedy, gdy jej karta jest nieaktywna. Sesja zgłoszona już jako zamknięta jest usuwana lokalnie bez kolejnego potwierdzenia ani wywołania RPC. Jeśli powłoka zakończy działanie w trakcie otwartego okna potwierdzenia, oczekująca akcja zamienia się w lokalne usunięcie karty. Zamknięcie aktywnej karty zaznacza sąsiednią kartę, a zamknięcie ostatniej karty przenosi fokus z powrotem na przycisk **Nowa karta SSH**. Numery kart pozostają niezmienne po usunięciu innej karty.

## Informacje o połączeniu i zamknięciu {#connection-and-closure-feedback}

Przycisk **Nowa karta SSH** natychmiast tworzy oczekującą kartę. Wyświetla ona nazwę węzła i tożsamość SSH, pokazuje upływający czas oczekiwania oraz pozostaje responsywna podczas otwierania powłoki przez demona. Nie ma tu sztucznych wartości procentowych ani fikcyjnych etapów uzgadniania połączenia. Przełączenie na inną kartę zachowuje ten wybór po nawiązaniu nowego połączenia. Zduplikowane żądania otwarcia są blokowane do czasu zakończenia próby.

Odrzucone połączenie wyświetla przyczynę na swojej karcie i oferuje przycisk **Ponów połączenie**. Przekroczenie limitu czasu transportu ma natomiast status **niepotwierdzone**: zdalna operacja mogła mimo wszystko zostać wykonana. Niepodpięte powłoki podlegają limitowi czasu rozłączenia klienta w demonie; nieudane żądanie przeglądarki nie jest dowodem zamknięcia. Niepowodzenie wykrywania węzła lub polityki ma osobną opcję ponowienia i nie pozostawia trwałego stanu ładowania.

Zamknięte panele zachowują historię przewijania, przyczynę zakończenia oraz kod wyjścia, jeśli są dostępne. Po błędzie odczytu lub zapisu wprowadzanie danych zostaje natychmiast zatrzymane, a Console wysyła żądanie zamknięcia. Sesja ma status **Nieznany stan** do momentu potwierdzenia tego zamknięcia. Nieudane ręczne zamknięcie zachowuje kartę oraz okno potwierdzenia z widoczną przyczyną i opcją ponowienia. Pomyślne zamknięcie usuwa kartę. Tryb wprowadzania tylko do odczytu nie nadpisuje zamkniętej sesji ani niedostępnego połączenia.

## Weryfikacja hosta przed połączeniem {#verify-the-host-before-connecting}

1. Zarejestruj węzeł wraz z nazwą hosta SSH, portem, użytkownikiem i poświadczeniem za pomocą [poleceń węzłów](./cli.md#nodes-infrastructure-machines).
2. Otwórz menu **Akcje przestrzeni roboczej** (wielokropek obok selektora węzła), a następnie wybierz **Zweryfikuj klucz hosta**. Demon odczytuje klucz serwera podczas uzgadniania połączenia bez uwierzytelniania.
3. Porównaj odcisk SHA256 z niezależnym zaufanym źródłem, takim jak konsola provisioningu hosta. W przypadku hosta OpenSSH administrator może uruchomić:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Wprowadź zweryfikowany odcisk klucza, aby zapisać zaufanie, a następnie wybierz **Nowa karta SSH**.

Zaobserwowany odcisk klucza nie jest dowodem tożsamości hosta. Weryfikacja nie może polegać na skopiowaniu klucza z tego samego niezaufanego połączenia sieciowego. Zastąpienie przypiętego klucza używa poprzedniego przypięcia jako warunku compare-and-swap i zamyka sesje dla tego węzła. Przypięcie dotyczy zarejestrowanego hosta, portu i nazwy użytkownika; zmiana tego celu wymaga ponownej weryfikacji.

Ten sam zarejestrowany odcisk chroni zautomatyzowane polecenia, wysyłanie plików oraz tunelowanie mesh. W przypadku nieprzypiętego celu automatyzacji Xec może użyć istniejącego zaufanego wpisu `known_hosts` na kontrolerze. Sesje interaktywne wymagają zweryfikowanego przypięcia przy rejestracji. Stos wybierający inne konto SSH lub inny port musi dostarczyć własne poświadczenia.

Podczas zmiany zarejestrowanego hosta, portu SSH lub konta podaj albo jawnie wyczyść powiązane poświadczenia w tej samej aktualizacji. Jeśli zapisanie nowych poświadczeń się nie powiedzie, zaktualizowana rejestracja pozostaje bez aktywnych poświadczeń. Ponów aktualizację tej rejestracji i zweryfikuj odcisk klucza hosta przed użyciem. Zdalne polecenie wysłane wcześniej może nadal zakończyć działanie po zmianie zaufania.

Przypięte klucze są przechowywane w bazie stanu SQLite demona. Otwarcie terminala wymaga dokładnego dopasowania przypiętego klucza przed uwierzytelnieniem. Sondowanie klucza hosta i otwieranie terminala korzystają z ograniczonego cyklu życia połączenia i żądania powłoki w Xec. Pule adapterów SSH utrzymują oddzielne polityki kluczy hostów niezależnie i zachowują je podczas ponownego łączenia.

## Odpowiadający przepływ pracy w CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Selektor węzła akceptuje zarejestrowaną nazwę lub identyfikator. Skrót `Ctrl+]` zamyka terminal CLI i przywraca lokalne ustawienia terminala. Opcja **Kopiuj polecenie CLI** w Console generuje to samo polecenie dla węzła.

Wyświetlanie listy terminali i ich zamykanie są ograniczone do tożsamości właściciela wywołującego. Lokalne sesje CLI należą do autoryzowanej przez system operacyjny lokalnej tożsamości demona; sesje przeglądarkowe należą do konta użytkownika i jego konkretnej uwierzytelnionej sesji. Inne logowanie w przeglądarce, nawet na to samo konto, nie może odczytywać ani kontrolować istniejącego terminala.

## Czas życia sesji i limity {#session-lifetime-and-limits}

| Ustawienie | Wartość domyślna |
| --- | --- |
| Włączone | `true` na węźle master |
| Aktywne sesje w ramach demona | 32 |
| Aktywne sesje na właściciela | 8 |
| Bezczynność bez danych wejściowych | 15 minut |
| Bezwzględny czas życia | 8 godzin |
| Brak odczytów wyjścia przez klienta | 90 sekund |
| Buforowane wyjście po stronie serwera na sesję | 256 KiB |
| Maksymalny rozmiar odczytu wyjścia | 64 KiB |
| Maksymalny rozmiar wejścia na wywołanie RPC | 8 KiB |
| Czas przechowywania zamkniętej sesji | 60 sekund |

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

Limity liczbowe muszą być dodatnimi liczbami całkowitymi; obsługiwane górne granice to 128 dla całego demona i 32 na właściciela. Ustawienie `enabled: false` wyłącza tworzenie terminali. Zbuduj i zrestartuj demona, aby zastosować nowy kod backendu lub konfigurację startową; sama przebudowa frontendu nie rejestruje nowych usług RPC.

Dane wyjściowe są przesyłane jako bajty base64 z bezwzględnym kursorem bajtowym, z zachowaniem granic znaków UTF-8 i protokołów terminala. Wolny odbiorca otrzymuje jawną liczbę utraconych bajtów. Pole `hasMore` pozwala klientowi pobrać pozostałe buforowane dane wyjściowe po zamknięciu powłoki. Dane wejściowe są sekwencjonowane i deduplikowane; niejednoznaczny błąd zapisu zamyka sesję zamiast ponawiać polecenie.

Zamknięcie sesji jest idempotentne po wygaśnięciu jej buforowanego stanu na serwerze, dzięki czemu starą kartę nadal można usunąć. Operacja ta nadal wymaga aktualnych uprawnień administratora. Aktywna sesja należąca do innego logowania pozostaje niedostępna.

## Autoryzacja i audyt {#authorization-and-audit}

Dostęp SSH wymaga roli administratora oraz aktualnej sesji użytkownika lub zaufanej lokalnej tożsamości gniazda Unix. Maszynowa rola `service_role` nie może otworzyć interaktywnego terminala. Demon ponownie weryfikuje autoryzację i własność przy każdej metodzie; jego dwusekundowy cykl czyszczący zamyka również unieważnione sesje, usunięte cele oraz wygasłe powłoki.

Zaufanie hosta oraz otwarcie terminala wymagają zapisu zdarzenia audytowego przed kontynuacją. Audyt rejestruje tożsamość celu, własność oraz zdarzenia cyklu życia. Celowo nie rejestruje poleceń, wyjścia terminala, haseł ani materiału kluczy. Skorzystaj z sekcji **Audyt** lub polecenia `omnitron audit --resource terminal`. Audyt czasu życia sesji nie jest transkryptem powłoki.

Poza interfejsem loopback używaj protokołu HTTPS. Biblioteka xterm.js działa bez automatycznego otwierania adresów URL oraz zapisu do schowka przez OSC 52. Wklejanie tekstu wielowierszowego lub zawierającego znaki sterujące wymaga zatwierdzenia. Opcja **Tylko do odczytu** wyłącza wprowadzanie danych w danym panelu; jest to lokalna kontrolka użyteczności, a nie osobne uprawnienie po stronie serwera. Zdalna powłoka nadal ma pełne uprawnienia systemowe zarejestrowanego użytkownika SSH.

## Co jest zachowywane {#what-persists}

Karty i ich wyjście są zachowywane podczas nawigacji w obrębie bieżącej instancji Console. Nie przetrwają przeładowania przeglądarki ani restartu demona. Zamknięcie przeglądarki kończy sesję po upływie limitu czasu rozłączenia. Żadne polecenia nie są automatycznie powtarzane ani żadna powłoka nie jest automatycznie ponownie podłączana. Jeśli samo zadanie musi przetrwać rozłączenie, użyj zdalnego multipleksera terminala.

Ta przestrzeń robocza udostępnia interaktywne powłoki PTY. Transfer plików, konfiguracja hosta przesiadkowego (jump host), przekazywanie agenta SSH, sesje współdzielone oraz trwałe nagrywanie sesji nie są tu udostępniane. Wymagają one osobnego projektu uprawnień i cyklu życia przed ich dodaniem.

Zobacz także: [Dostęp do Console](./access.md), [Zalecenia bezpieczeństwa Xterm](https://xtermjs.org/docs/guides/security/) oraz [Inspekcja odcisków kluczy OpenSSH](https://man.openbsd.org/ssh-keygen.1).
