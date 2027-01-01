---
id: "pl/omnitron/terminal"
slug: "/pl/docs/omnitron/terminal"
title: "Obszar roboczy SSH"
description: "Wiele kart SSH za pośrednictwem Xec, z przypiętymi kluczami hosta, bieżącą autoryzacją i ograniczonymi sesjami współdzielonymi z CLI."
locale: "pl"
canonicalId: "omnitron/terminal"
canonicalSha256: "bbaa5831dc8b2087"
---

# Obszar roboczy SSH {#ssh-workspace}

Otwórz **SSH workspace** z paska bocznego lub **SSH** na zarejestrowanym węźle. Każda karta tworzy niezależną interaktywną powłokę, używając tożsamości SSH skonfigurowanej dla danego węzła. Obszar roboczy obsługuje widok podzielony, wyszukiwanie w terminalu, kontrolki rozmiaru czcionki, kopiowanie zaznaczenia, lokalny tryb tylko do odczytu oraz podgląd przed wklejeniem znaków nowej linii lub znaków sterujących.

Usługa działa na węźle master z uwierzytelnianiem i audytem opartym na PostgreSQL. Właścicielem połączenia SSH jest demon. Poświadczenia pozostają na serwerze. Przeglądarka renderuje terminal za pomocą leniwie ładowanego xterm.js; CLI korzysta z tej samej usługi RPC `OmnitronTerminal`. Xec odpowiada za uwierzytelnianie SSH, transport protokołu oraz cykl życia kanału.

## Granica integracji {#integration-boundary}

Opublikowane CLI Omnitron używa klasy `SSHClient` z pakietu `@xec-sh/ssh` z Xec. [Omnitron 0.4.45](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/package.json) deklaruje `^0.13.11` zarówno dla pakietu SSH, jak i głównego pakietu Xec. [Lista kontrolna wydania](./release-readiness.md) wyjaśnia, jak zakwalifikować aktualizację środowiska uruchomieniowego przed aktywowaniem jej na kontrolerze.

Sterownik terminala korzysta z API sondowania klucza hosta, `connect` oraz `requestShell` współdzielonego klienta. Jego referencja połączenia udostępnia zdarzenia cyklu życia; surowa obsługa transportu pozostaje prywatna. Kontrakty kanału SSH i SFTP należą do `@xec-sh/ssh`. Omnitron odpowiada za autoryzację sesji, wybór celu, rozmiar PTY, sekwencjonowanie wejścia i retencję wyjścia. Nie dodaje drugiego klienta protokołu ani nie duplikuje uwierzytelniania i cyklu życia żądań z Xec.

Zautomatyzowane polecenia i wysyłanie plików korzystają z adaptera wykonania Xec Core. Masowe wysyłanie plików ma własny silnik, dzięki czemu zamknięcie transferu nie może zamknąć połączeń sterujących. Tunele mesh utrzymują dzierżawy w puli pakietu SSH: limity bezczynności lub czasu życia nie mogą zamknąć połączenia z aktywną dzierżawą. Po zamknięciu ostatniego tunelu wznawiane jest normalne zwalnianie zasobów. Nieudane zamknięcie tunelu jest zwracane do jego właściciela i nie jest raportowane jako pomyślne sprzątanie. Interaktywne sesje terminala zachowują własne limity sesji opisane poniżej, zamiast dziedziczyć politykę bezczynności puli automatyzacji.

## Praca z kartami {#working-with-tabs}

Ścieżka nawigacji (breadcrumbs) identyfikuje obszar roboczy bez powielania tytułu strony. Selektor węzła oraz przycisk **New SSH tab** pozostają widoczne; menu **Workspace actions** zawiera weryfikację klucza hosta, równoważne polecenie CLI oraz dziennik audytu.

Przełącznik układu domyślnie wskazuje **1 pane**: wyświetlana jest tylko wybrana karta. Wybranie **2 panes** jawnie włącza widok podzielony, pokazując wybraną kartę oraz powiązaną z nią drugą sesję. Przełączanie się między dwoma widocznymi panelami zamienia aktywne zaznaczenie w obrębie tej pary bez wciągania trzeciej karty; skupienie (focus) na panelu drugorzędnym aktywuje go w czysty sposób, natomiast tylko panel główny lub pojedynczy automatycznie przejmuje focus klawiatury po zamontowaniu lub zmianie układu. Każdy panel jest oznaczony swoją stałą nazwą karty. Obszar roboczy dzieli dostępną przestrzeń między obie sesje: obok siebie, gdy obszar treści ma co najmniej 960 px szerokości, a w przeciwnym razie jedna pod drugą. Oba panele mieszczą się w oknie. Zamknięcie kart do jednej pozostałej resetuje układ do jednego panelu. Historia przewijania (scrollback) działa niezależnie w każdym terminalu, a zmiana rozmiaru okna lub paska bocznego aktualizuje wymiary zdalnego PTY. Karty pozostają połączone podczas nawigacji w Console, w tym przy użyciu ścieżki nawigacji.

Każdy panel udostępnia przełącznik trybu wprowadzania, wyszukiwanie oraz menu **Terminal actions**. Tryb **READ** wyłącza lokalne wprowadzanie z klawiatury i wklejanie; nie zmienia uprawnień zdalnego konta. Wyszukiwanie otwiera się ikoną lupy lub skrótem **Ctrl/⌘ + Shift + F**. Użyj **Enter**, aby przejść do następnego dopasowania, **Shift + Enter**, aby przejść do poprzedniego, oraz **Escape**, aby wrócić do powłoki. Menu akcji udostępnia kopiowanie zaznaczenia oraz rozmiary tekstu od 10 do 24 px z opcją resetu do 14 px. Każda karta ma własny przycisk zamknięcia. Klawisz **Delete** na karcie z focusem wywołuje tę samą akcję. Działająca sesja wymaga potwierdzenia wskazującego jej cel, także wtedy, gdy karta jest nieaktywna. Sesja zgłoszona już jako zamknięta jest usuwana lokalnie bez kolejnego potwierdzenia ani wywołania RPC. Jeśli powłoka zakończy działanie, gdy okno potwierdzenia jest otwarte, oczekująca akcja staje się lokalnym usunięciem karty. Zamknięcie aktywnej karty wybiera sąsiednią kartę; zamknięcie ostatniej karty przenosi focus na **New SSH tab**. Numery kart pozostają stałe po usunięciu innej karty.

## Informacje o połączeniu i zamykaniu {#connection-and-closure-feedback}

**New SSH tab** natychmiast tworzy kartę w stanie oczekiwania. Wyświetla nazwę węzła i tożsamość SSH, pokazuje czas oczekiwania oraz pozostaje responsywna, podczas gdy demon otwiera powłokę. Nie ma tu sztucznych wartości procentowych ani zmyślonych etapów uzgadniania połączenia. Przełączenie na inną kartę zachowuje ten wybór po nawiązaniu nowego połączenia. Zduplikowane żądania otwarcia są blokowane do czasu zakończenia próby.

Odrzucone połączenie wyświetla przyczynę w swojej karcie i oferuje przycisk **Retry connection**. Przekroczenie limitu czasu transportu wyświetla status **unconfirmed**: zdalna operacja mogła mimo to zostać wykonana. Niepodpięte powłoki podlegają limitowi czasu rozłączenia klienta po stronie demona; nieudane żądanie przeglądarki nie jest dowodem zamknięcia sesji. Niepowodzenie wykrywania węzła/polityki ma osobną opcję ponowienia i nie pozostawia trwałego stanu ładowania.

Zamknięte panele zachowują historię przewijania (scrollback), przyczynę zakończenia oraz kod wyjścia, jeśli są dostępne. Po błędzie odczytu/zapisu wprowadzanie zostaje natychmiast zatrzymane, a Console wysyła żądanie zamknięcia. Sesja jest oznaczona jako **State unknown** do czasu potwierdzenia zamknięcia. Nieudane ręczne zamknięcie zachowuje kartę oraz okno dialogowe potwierdzenia z widoczną przyczyną i możliwością ponowienia. Pomyślne zamknięcie usuwa kartę. Tryb wprowadzania tylko do odczytu nie nadpisuje stanu zamkniętej sesji ani niedostępnego połączenia.

## Weryfikacja hosta przed połączeniem {#verify-the-host-before-connecting}

1. Zarejestruj węzeł z jego nazwą hosta SSH, portem, użytkownikiem i poświadczeniami za pomocą [poleceń węzła](./cli.md#nodes-infrastructure-machines).
2. Otwórz menu **Workspace actions** (ikona wielokropka obok selektora węzła), a następnie wybierz **Verify host key**. Demon odczytuje klucz serwera podczas uzgadniania połączenia bez uwierzytelniania.
3. Porównaj odcisk SHA256 z niezależnym zaufanym źródłem, takim jak konsola provisioningowa hosta. Na hoście OpenSSH administrator może uruchomić:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Wprowadź zweryfikowany odcisk, aby zapisać zaufanie, a następnie wybierz **New SSH tab**.

Zaobserwowany odcisk nie jest dowodem tożsamości hosta. Weryfikacja nie może polegać na skopiowaniu klucza z tego samego niezaufanego połączenia sieciowego. Zastąpienie przypiętego klucza używa poprzedniego przypięcia jako warunku compare-and-swap i zamyka sesje dla tego węzła. Przypięcie dotyczy zarejestrowanego hosta, portu i nazwy użytkownika; zmiana tego celu wymaga ponownej weryfikacji.

Ten sam zarejestrowany odcisk chroni zautomatyzowane polecenia, wysyłanie plików i tunelowanie mesh. Dla nieprzypiętego celu automatyzacji Xec może użyć istniejącego zaufanego wpisu `known_hosts` na kontrolerze. Sesje interaktywne wymagają zweryfikowanego przypięcia w rejestracji. Stos wybierający inne konto SSH lub inny port musi dostarczyć własne poświadczenia.

Podczas zastępowania zarejestrowanego hosta, portu SSH lub konta należy w tej samej aktualizacji podać lub jawnie wyczyścić jego poświadczenia. Jeśli zapisanie nowych poświadczeń nie powiedzie się, zastąpiona rejestracja pozostaje bez aktywnych poświadczeń. Ponów aktualizację tej rejestracji i zweryfikuj odcisk hosta przed użyciem. Wysłane już zdalne polecenie może nadal zakończyć się po zmianie zaufania.

Przypięcia są przechowywane w magazynie stanu SQLite demona. Otwarcie terminala wymaga dokładnego dopasowania przypięcia przed uwierzytelnieniem. Sondowanie klucza hosta oraz otwieranie terminala korzystają z ograniczonego cyklu życia połączenia i żądania powłoki w Xec. Pule adapterów SSH utrzymują odrębne polityki kluczy hosta oddzielnie i zachowują je podczas ponownego łączenia.

## Równoważny przepływ pracy w CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Użyj `--expect <fingerprint>` w kontrolach nieinteraktywnych, aby wymagać pełnego identyfikatora zarejestrowanego węzła oraz zgodnych zaobserwowanego i zaufanego odcisku SHA256. Selektor węzła akceptuje zarejestrowaną nazwę lub identyfikator. Skrót `Ctrl+]` zamyka terminal CLI i przywraca lokalne ustawienia terminala. Opcja **Copy CLI command** w Console generuje to samo polecenie dla węzła.

Wyświetlanie listy terminali i ich zamykanie jest ograniczone do tożsamości właściciela wywołującego żądanie. Lokalne sesje CLI należą do lokalnej tożsamości demona autoryzowanej przez system operacyjny; sesje przeglądarkowe należą do konta użytkownika i jego konkretnej uwierzytelnionej sesji. Inne logowanie w przeglądarce, nawet na to samo konto, nie może odczytywać ani kontrolować istniejącego terminala.

## Czas życia i limity sesji {#session-lifetime-and-limits}

| Ustawienie | Wartość domyślna |
| --- | --- |
| Włączone | `true` na węźle master |
| Aktywne sesje w ramach demona | 32 |
| Aktywne sesje na właściciela | 8 |
| Bezczynność bez danych wejściowych | 15 minut |
| Bezwzględny czas życia | 8 godzin |
| Brak odczytów wyjścia przez klienta | 90 sekund |
| Zachowywane wyjście serwera na sesję | 256 KiB |
| Maksymalny rozmiar odczytu wyjścia | 64 KiB |
| Maksymalny rozmiar wejścia na wywołanie RPC | 8 KiB |
| Retencja zamkniętej sesji | 60 sekund |

Dostosuj `TerminalPolicy` programowo poprzez `IDaemonConfig.terminal` (na przykład w `DaemonStartOptions`; `terminal` nie jest odczytywane z `omnitron.config.ts` ani z `~/.omnitron/config.json`):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

Limity liczbowe muszą być dodatnimi liczbami całkowitymi; obsługiwane górne granice to 128 dla całego demona i 32 na właściciela. `enabled: false` wyłącza tworzenie terminali. Zbuduj i uruchom ponownie demona, aby zastosować nowy kod backendu lub konfigurację startową; sama przebudowa frontendu nie rejestruje nowych usług RPC.

Wyjście jest przesyłane jako bajty zakodowane w base64 z bezwzględnym kursorem bajtowym, z zachowaniem granic znaków UTF-8 i protokołów terminala. Wolny odbiorca otrzymuje jawną liczbę utraconych bajtów. Pole `hasMore` pozwala klientowi pobrać pozostałe zachowane wyjście po zamknięciu powłoki. Wejście jest sekwencjonowane i deduplikowane; niejednoznaczny błąd zapisu zamyka sesję zamiast ponawiać wysłanie polecenia.

Zamknięcie sesji jest idempotentne po wygaśnięciu jej zachowanego stanu na serwerze, dzięki czemu starą kartę nadal można usunąć. Operacja ta nadal wymaga aktualnych uprawnień administratora. Aktywna sesja należąca do innego logowania pozostaje niedostępna.

## Autoryzacja i audyt {#authorization-and-audit}

SSH wymaga roli administratora i aktualnej sesji użytkownika albo zaufanej lokalnej tożsamości gniazda Unix. Maszynowa rola `service_role` nie może otworzyć interaktywnego terminala. Demon ponownie sprawdza autoryzację i własność przy każdym wywołaniu metody; jego dwusekundowy cykl porządkujący zamyka również unieważnione sesje, usunięte cele i wygasłe powłoki.

Zapisanie zaufania do hosta i otwarcie terminala wymagają wpisu w audycie przed kontynuowaniem. Audyt rejestruje tożsamość celu, własność oraz zdarzenia cyklu życia. Celowo nie rejestruje poleceń, wyjścia terminala, haseł ani materiału kluczy. Użyj **Audit** lub `omnitron audit --resource terminal`. Audyt czasu życia sesji nie jest transkrypcją powłoki.

Poza interfejsem loopback należy używać HTTPS. xterm.js działa bez automatycznego otwierania adresów URL oraz bez zapisu do schowka przez OSC 52. Wklejanie wielu linii lub znaków sterujących wymaga potwierdzenia. Opcja **Read only** wyłącza wprowadzanie dla danego panelu; jest to lokalna funkcja użyteczności, a nie osobne uprawnienie serwerowe. Zdalna powłoka nadal posiada pełne uprawnienia systemowe zarejestrowanego użytkownika SSH.

## Co jest utrwalane {#what-persists}

Karty i ich wyjście przetrwają nawigację wewnątrz bieżącej sesji Console. Nie przetrwają odświeżenia przeglądarki ani restartu demona. Zamknięcie przeglądarki kończy sesję po upływie limitu czasu rozłączenia. Żadne polecenia nie są automatycznie odtwarzane ani żadna powłoka nie jest automatycznie podpinana ponownie. Użyj zdalnego multipleksera terminala, jeśli samo zadanie musi działać dłużej niż połączenie.

Ten obszar roboczy zapewnia interaktywne powłoki PTY. Transfer plików, konfiguracja jump-hosta, przekazywanie agenta SSH, współdzielone sesje oraz trwałe nagrywanie sesji nie są tu udostępnione. Przed ich dodaniem wymagają osobnego zaprojektowania uprawnień i cyklu życia.

Zobacz [Dostęp do Console](./access.md), [Wytyczne bezpieczeństwa Xterm](https://xtermjs.org/docs/guides/security/) oraz [Inspekcję odcisków OpenSSH](https://man.openbsd.org/ssh-keygen.1).
