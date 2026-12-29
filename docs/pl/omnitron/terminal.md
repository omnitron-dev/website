---
id: "pl/omnitron/terminal"
slug: "/pl/docs/omnitron/terminal"
title: "Przestrzeń robocza SSH"
description: "Wiele kart SSH przez Xec, z przypiętymi kluczami hostów, autoryzacją na żywo oraz ograniczonymi sesjami współdzielonymi z CLI."
locale: "pl"
canonicalId: "omnitron/terminal"
canonicalSha256: "b8b51bb734dc0e6f"
---

# Przestrzeń robocza SSH {#ssh-workspace}

Otwórz **SSH workspace** z paska bocznego lub **SSH** na zarejestrowanym węźle. Każda karta tworzy niezależną powłokę interaktywną z użyciem tożsamości SSH skonfigurowanej dla danego węzła. Przestrzeń robocza obsługuje widok podzielony, wyszukiwanie w terminalu, sterowanie rozmiarem czcionki, kopiowanie zaznaczenia, lokalny tryb tylko do odczytu oraz podgląd przed wklejeniem znaków nowej linii lub znaków sterujących.

Usługa działa na węźle master z uwierzytelnianiem i audytem opartym na PostgreSQL. Połączenie SSH należy do demona. Poświadczenia pozostają na serwerze. Przeglądarka renderuje terminal za pomocą ładowanej leniwie biblioteki xterm.js; CLI korzysta z tej samej usługi RPC `OmnitronTerminal`. Xec odpowiada za uwierzytelnianie SSH, transport protokołu oraz cykl życia kanału.

## Granica integracji {#integration-boundary}

Opublikowane CLI Omnitron używa `SSHClient` z Xec z pakietu `@xec-sh/ssh`. [Omnitron 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/package.json) deklaruje `^0.13.10` zarówno dla pakietu SSH, jak i podstawowego pakietu Xec. Dokument poświęcony [liście kontrolnej wydania](./release-readiness.md) wyjaśnia, jak zakwalifikować aktualizację środowiska uruchomieniowego przed jego aktywacją na kontrolerze.

Sterownik terminala korzysta z API sondowania klucza hosta, `connect` oraz `requestShell` współdzielonego klienta. Jego referencja połączenia udostępnia zdarzenia cyklu życia; surowa obsługa transportu pozostaje prywatna. Kontrakty kanału SSH i SFTP należą do `@xec-sh/ssh`. Omnitron zarządza autoryzacją sesji, wyborem celu, rozmiarem PTY, sekwencjonowaniem danych wejściowych oraz retencją danych wyjściowych. Nie dodaje drugiego klienta protokołu ani nie duplikuje uwierzytelniania i cyklu życia żądań z Xec.

Zautomatyzowane polecenia i wysyłanie plików korzystają z adaptera wykonawczego Xec Core. Zbiorcze wysyłanie plików ma osobny silnik, dzięki czemu zamknięcie transferu nie może zamknąć połączeń sterujących. Tunele mesh utrzymują dzierżawy w puli pakietu SSH: limity bezczynności lub czasu życia nie mogą zamknąć połączenia z aktywną dzierżawą. Po zamknięciu ostatniego tunelu wznawiane jest zwykłe zwalnianie zasobów. Nieudane zamknięcie tunelu jest zwracane do jego właściciela; nie jest raportowane jako pomyślne sprzątanie. Interaktywne sesje terminala utrzymują własne limity sesji opisane poniżej, zamiast dziedziczyć politykę bezczynności puli automatyzacji.

## Praca z kartami {#working-with-tabs}

Ścieżka nawigacji identyfikuje przestrzeń roboczą bez duplikowania tytułu strony. Selektor węzła i przycisk **New SSH tab** pozostają widoczne; menu **Workspace actions** zawiera weryfikację klucza hosta, równoważne polecenie CLI oraz dziennik audytu.

Domyślnie kontrolka układu wskazuje **1 pane**: wyświetlana jest tylko wybrana karta. Wybranie **2 panes** jawnie włącza widok podzielony, pokazujący wybraną kartę oraz powiązaną z nią sesję towarzyszącą. Przełączanie między dwoma widocznymi panelami zamienia aktywne zaznaczenie w ramach tej pary bez wciągania trzeciej karty; skupienie na panelu drugorzędnym płynnie go aktywuje, podczas gdy tylko panel główny lub pojedynczy przejmuje automatyczny fokus klawiatury przy montowaniu lub zmianie układu. Każdy panel jest oznaczony swoją stabilną nazwą karty. Przestrzeń robocza dzieli dostępną przestrzeń między dwie sesje: obok siebie, gdy obszar zawartości ma co najmniej 960 px szerokości, a w przeciwnym razie jedna nad drugą. Oba panele mieszczą się w oknie. Zamknięcie kart do jednej przywraca układ jednopanelowy. Bufor przewijania przewija się niezależnie w każdym terminalu, a zmiana rozmiaru okna lub paska bocznego aktualizuje wymiary zdalnego PTY. Karty pozostają połączone podczas przechodzenia po nawigacji Console, w tym po ścieżce nawigacji.

Każdy panel udostępnia tryb wprowadzania, wyszukiwanie oraz menu **Terminal actions**. **READ** wyłącza lokalne wprowadzanie z klawiatury i wklejanie; nie zmienia uprawnień zdalnego konta. Wyszukiwanie otwiera się ikoną lupy lub skrótem **Ctrl/⌘ + Shift + F**. Użyj **Enter**, aby przejść do następnego dopasowania, **Shift + Enter** dla poprzedniego dopasowania oraz **Escape**, aby wrócić do powłoki. Menu akcji udostępnia kopiowanie zaznaczenia oraz rozmiary tekstu od 10 do 24 px, z resetem do 14 px. Każda karta ma własny przycisk zamykania. Naciśnięcie **Delete** na aktywnej karcie wywołuje tę samą akcję. Działająca sesja wymaga potwierdzenia wskazującego cel, również wtedy, gdy jej karta jest nieaktywna. Sesja już zgłoszona jako zamknięta jest usuwana lokalnie bez kolejnego potwierdzenia ani wywołania RPC. Jeśli powłoka zakończy działanie, gdy okno potwierdzenia jest otwarte, oczekująca akcja staje się lokalnym czyszczeniem karty. Zamknięcie aktywnej karty wybiera sąsiednią kartę; zamknięcie ostatniej karty przenosi fokus na **New SSH tab**. Numery kart pozostają stabilne po usunięciu innej karty.

## Informacje o połączeniu i zamykaniu {#connection-and-closure-feedback}

Przycisk **New SSH tab** natychmiast tworzy oczekującą kartę. Wskazuje ona węzeł oraz tożsamość SSH, pokazuje czas oczekiwania i pozostaje responsywna, podczas gdy demon otwiera powłokę. Nie ma zmyślonych wartości procentowych ani etapów uzgadniania. Przełączenie na inną kartę zachowuje ten wybór po nawiązaniu nowego połączenia. Zduplikowane żądania otwarcia są blokowane do czasu powrotu próby.

Odrzucone połączenie wyświetla powód w swojej karcie i oferuje przycisk **Retry connection**. Przekroczenie limitu czasu transportu wyświetla natomiast status **unconfirmed**: zdalna operacja mogła mimo wszystko zostać wykonana. Niepodłączone powłoki podlegają limitowi czasu rozłączenia klienta w demonie; nieudane żądanie przeglądarki nie stanowi dowodu zamknięcia. Nieudane wykrywanie węzłów lub polityk ma osobny mechanizm ponawiania i nie pozostawia trwałego stanu ładowania.

Zamknięte panele zachowują swój bufor przewijania, powód zakończenia oraz kod wyjścia, gdy są dostępne. Po błędzie odczytu lub zapisu wprowadzanie zostaje natychmiast zatrzymane, a Console żąda zamknięcia. Sesja jest wyświetlana jako **State unknown** do czasu potwierdzenia tego zamknięcia. Nieudane ręczne zamknięcie pozostawia kartę i okno potwierdzenia z widocznym powodem oraz opcją ponowienia. Pomyślne zamknięcie usuwa kartę. Tryb wprowadzania tylko do odczytu nie nadpisuje zamkniętej sesji ani niedostępnego połączenia.

## Weryfikacja hosta przed połączeniem {#verify-the-host-before-connecting}

1. Zarejestruj węzeł z jego nazwą hosta SSH, portem, użytkownikiem i poświadczeniem za pomocą [poleceń węzła](./cli.md#nodes-infrastructure-machines).
2. Otwórz **Workspace actions** (wielokropek obok selektora węzła), a następnie wybierz **Verify host key**. Demon obserwuje klucz serwera w uzgadnianiu, które nie wykonuje uwierzytelniania.
3. Porównaj odcisk SHA256 z niezależnym zaufanym źródłem, takim jak konsola provisioningu hosta. W przypadku hosta OpenSSH administrator może uruchomić:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Wprowadź zweryfikowany odcisk, aby zapisać zaufanie, a następnie wybierz **New SSH tab**.

Zaobserwowany odcisk nie jest dowodem tożsamości hosta. Weryfikacja nie może polegać na skopiowaniu klucza z tego samego niezaufanego połączenia sieciowego. Zastąpienie przypięcia wykorzystuje poprzednie przypięcie jako warunek compare-and-swap i zamyka sesje dla tego węzła. Przypięcie dotyczy zarejestrowanego hosta, portu i nazwy użytkownika; zmiana tego celu wymaga ponownej weryfikacji.

Ten sam zarejestrowany odcisk chroni zautomatyzowane polecenia, wysyłanie plików oraz tunelowanie mesh. Dla nieprzypiętego celu automatyzacji Xec może użyć istniejącego zaufanego wpisu `known_hosts` na kontrolerze. Sesje interaktywne wymagają zweryfikowanego przypięcia z rejestracji. Stos wybierający inne konto SSH lub port musi dostarczyć własne poświadczenia.

Podczas zastępowania zarejestrowanego hosta, portu SSH lub konta należy w tej samej aktualizacji podać lub jawnie wyczyścić jego poświadczenia. Jeśli zapisanie nowych poświadczeń nie powiedzie się, zastępująca rejestracja pozostaje bez aktywnych poświadczeń. Ponów aktualizację tej rejestracji i zweryfikuj odcisk jej hosta przed użyciem. Wysłane już zdalne polecenie może mimo to zakończyć się po zmianie zaufania.

Przypięcia są przechowywane w magazynie stanu SQLite demona. Otwarcie terminala wymaga dokładnego dopasowania przypięcia przed uwierzytelnieniem. Sondowanie klucza hosta oraz otwieranie terminala korzystają z ograniczonego cyklu życia połączenia i żądania powłoki w Xec. Pule adapterów SSH utrzymują odrębne polityki kluczy hostów oddzielnie i zachowują je podczas ponownego łączenia.

## Równoważny przepływ pracy w CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Selektor węzła akceptuje zarejestrowaną nazwę lub ID. Skrót `Ctrl+]` zamyka terminal CLI i przywraca ustawienia lokalnego terminala. **Copy CLI command** w Console generuje to samo polecenie węzła.

Wyświetlanie listy i zamykanie terminali są ograniczone do tożsamości właściciela wywołującego. Lokalne sesje CLI należą do autoryzowanej przez system operacyjny lokalnej tożsamości demona; sesje przeglądarkowe należą do konta człowieka i jego konkretnej uwierzytelnionej sesji. Inne logowanie w przeglądarce, nawet na to samo konto, nie może odczytywać ani kontrolować istniejącego terminala.

## Czas życia i limity sesji {#session-lifetime-and-limits}

| Ustawienie | Wartość domyślna |
| --- | --- |
| Włączone | `true` na węźle master |
| Aktywne sesje w całym demonie | 32 |
| Aktywne sesje na właściciela | 8 |
| Bezczynność bez danych wejściowych | 15 minut |
| Bezwzględny czas życia | 8 godzin |
| Brak odczytów wyjścia przez klienta | 90 sekund |
| Zachowywane wyjście serwera na sesję | 256 KiB |
| Maksymalny odczyt wyjścia | 64 KiB |
| Maksymalne wejście na wywołanie RPC | 8 KiB |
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

Liczby muszą być dodatnimi liczbami całkowitymi; obsługiwane górne limity to 128 dla całego demona i 32 na właściciela. `enabled: false` wyłącza tworzenie terminali. Zbuduj i zrestartuj demona, aby zastosować nowy kod backendu lub konfigurację startową; sama przebudowa frontendu nie rejestruje nowych usług RPC.

Wyjście przesyłane jest jako bajty base64 z bezwzględnym kursorem bajtowym, zachowując granice UTF-8 oraz protokoły terminala. Wolny odbiornik otrzymuje jawną liczbę odrzuconych bajtów. `hasMore` pozwala klientowi pobrać pozostałe zachowane wyjście po zamknięciu powłoki. Wejście jest sekwencjonowane i deduplikowane; niejednoznaczny błąd zapisu zamyka sesję zamiast ponownego wykonania polecenia.

Zamknięcie sesji jest idempotentne po wygaśnięciu jej zachowanego stanu na serwerze, więc starą kartę nadal można usunąć. Operacja ta wciąż wymaga aktualnych uprawnień administratora. Aktywna sesja należąca do innego logowania pozostaje niedostępna.

## Autoryzacja i audyt {#authorization-and-audit}

SSH wymaga roli administratora i bieżącej sesji człowieka albo zaufanej lokalnej tożsamości gniazda Unix. Maszynowa rola `service_role` nie może otworzyć terminala interaktywnego. Demon ponownie sprawdza autoryzację i własność przy każdej metodzie; jego dwusekundowe czyszczenie zamyka również unieważnione sesje, usunięte cele oraz wygasłe powłoki.

Zaufanie hosta oraz otwarcie terminala wymagają zapisu audytu przed kontynuacją. Audyt rejestruje tożsamość celu, własność oraz zdarzenia cyklu życia. Celowo nie rejestruje poleceń, wyjścia terminala, haseł ani materiału kluczy. Użyj **Audit** lub `omnitron audit --resource terminal`. Audyt czasu życia sesji nie jest transkryptem powłoki.

Poza interfejsem loopback używaj HTTPS. Biblioteka xterm.js działa bez automatycznego otwierania adresów URL oraz bez zapisów do schowka przez OSC 52. Wklejanie wielu linii lub znaków sterujących wymaga potwierdzenia po przeglądzie. **Read only** wyłącza wprowadzanie dla tego panelu; jest to lokalna kontrolka użyteczności, a nie osobne uprawnienie serwera. Zdalna powłoka nadal ma pełne uprawnienia systemowe zarejestrowanego użytkownika SSH.

## Co jest zachowywane {#what-persists}

Karty i ich wyjście przetrwają nawigację wewnątrz bieżącej sesji Console. Nie przetrwają przeładowania przeglądarki ani restartu demona. Zamknięcie przeglądarki kończy sesję po upływie limitu czasu rozłączenia. Żadne polecenia nie są automatycznie odtwarzane, a żadna powłoka nie jest automatycznie ponownie dołączana. Użyj zdalnego multipleksera terminali, gdy samo obciążenie musi przetrwać połączenie.

Ta przestrzeń robocza udostępnia interaktywne powłoki PTY. Przesyłanie plików, konfiguracja jump-hosta, przekierowywanie agenta SSH, współdzielone sesje oraz trwałe nagrywanie sesji nie są tu udostępniane. Wymagają one osobnego projektu uprawnień i cyklu życia przed ich dodaniem.

Zobacz [Dostęp do Console](./access.md), [wytyczne bezpieczeństwa Xterm](https://xtermjs.org/docs/guides/security/) oraz [inspekcja odcisku klucza OpenSSH](https://man.openbsd.org/ssh-keygen.1).
