---
sidebar_position: 5
id: "pl/deployment/bare-metal"
slug: "/pl/docs/deployment/bare-metal"
title: "Linux z systemd"
description: "Określ zakres usługi, przygotuj nadzór i zweryfikuj wydanie na hoście z systemem Linux lub maszynie wirtualnej."
locale: "pl"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Uruchamianie Omnitron w systemie Linux z systemd {#run-omnitron-on-linux-with-systemd}

Zacznij od konta usługi oraz jego katalogu instancji. Na istniejącym hoście
sprawdź bieżącą instalację przed zmianą jednostek, środowiska uruchomieniowego
lub wyboru aplikacji. Zachowaj bieżące kompilacje ról i identyfikatory wydań
aplikacji na potrzeby odzyskiwania.

## Topologia {#topology}

W [trybie rezydentnym](../omnitron/architecture.md#component-map) systemd
nadzoruje procesy owner i guardian. Guardian nadzoruje backend. Owner
uruchamia procesy aplikacji, które mogą przetrwać kompatybilne przekazanie
backendu.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Sprawdź rzeczywisty tryb za pomocą `omnitron status`. Samodzielny demon może
mieć pojedynczą usługę. Korzystaj z informacji o rolach zgłaszanych przez Twoją
instalację.

## Wymagania wstępne {#prerequisites}

- Sprawdź [wymagania środowiska uruchomieniowego](../getting-started/installation.md#prerequisites)
  dla CLI i aplikacji.
- Wybierz konto i trwały katalog instancji. Używaj tej samej wartości
  `OMNITRON_HOME` podczas sprawdzania tej instancji.
- Sprawdź miejsce na dysku dla nowego środowiska uruchomieniowego, zachowanego
  wydania oraz danych odzyskiwania. Upewnij się, że konto usługi może odczytywać
  konfigurację aplikacji.

```bash
node --version
omnitron --version
omnitron service status
```

## Dostarczenie kompilacji {#ship-the-build}

Zbuduj i zakwalifikuj aplikację na kompatybilnym środowisku docelowym.
[Przygotuj wydanie](../omnitron/releases.md#deploy-a-qualified-release)
na kontrolerze i zweryfikuj jego odbiorcę. Wydanie aplikacji oraz środowisko
uruchomieniowe Omnitron mają osobne tożsamości i procedury aktualizacji.

## Wybór zakresu usługi {#systemd-unit}

| Zakres | Katalog jednostek | Granica operacyjna |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Zarządzane przez menedżera użytkownika konta usługi |
| `system` | `/etc/systemd/system/` | Instalacja na poziomie hosta wymagająca przeglądu administratora |

W przypadku istniejącej instalacji rezydentnej z wybranym zapieczętowanym
środowiskiem uruchomieniowym przygotuj proponowane definicje usług w docelowym
zakresie. W tym przykładzie użyto menedżera użytkownika. Przygotowanie zapisuje
plan i pozostawia uruchomione procesy bez zmian.

```bash
omnitron service install --scope user --prepare
```

Sprawdź sumy kontrolne środowiska uruchomieniowego, zakres i tożsamość
instancji. Niezależnie wybrany owner musi spełniać wymagania backendu. W
przypadku czystego hosta Linux uruchamianego jako rezydentny węzeł podrzędny w
trybie systemowym z dedykowanym kontem zainicjuj wyłącznie politykę
rezydentnego węzła podrzędnego (`omnitron service initialize-system-slave --check`,
a następnie `<review>`), uruchom `omnitron service install --scope system --prepare`,
opublikuj pierwszy prywatny rekord nadzoru (`omnitron service publish-initial-system-plan
--check`, a następnie `<review>`) i poproś administratora root o sprawdzenie oraz
zainstalowanie zatrzymanej pary jednostek `/etc/systemd/system` za pomocą
`omnitron service system-pair-initial review|install|observe --publication <base64url>`
w czystym środowisku. Zobacz [przygotowanie usług i pary systemowe](../omnitron/cli.md#omnitron-service-installuninstallstatus)
oraz [dostarczanie systemu Linux](../omnitron/cluster.md#linux-system-delivery),
aby poznać kroki dla dedykowanego konta Linux i administratora.

## Włączenie i weryfikacja {#enable--start}

Dla powyższego zakresu użytkownika instalacja używa polecenia `omnitron service install --scope user`.
Instaluj dopiero po przejrzeniu planu i wykonaniu wszelkich wymaganych zatrzymań.
Jeśli podczas przygotowania podano skrót ownera, podaj ten sam skrót podczas
instalacji. Zachowaj dostępność poprzedniego planu i środowiska uruchomieniowego
aż do akceptacji.

Odczytaj wynik na tym samym koncie.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

W przypadku zakresu systemowego sprawdź menedżera systemowego bez flagi `--user`.
Dopasuj commity procesów owner, guardian i backend do planu. Wyjaśnij każdą
brakującą lub nieaktualną obserwację ownera przed wprowadzeniem zmian w aplikacjach.

## Konfiguracja bazy danych {#database-setup}

Zidentyfikuj bazę danych i wolumen używane przez każdą usługę. Porównaj
działający schemat z [historią migracji](../omnitron/releases.md#inspect-migration-provenance).
Przetestuj odzyskiwanie na odizolowanej kopii przed zaakceptowaniem zmiany
schematu.

## Odwrotne proxy {#reverse-proxy-nginx}

Skieruj publiczną nazwę hosta do docelowej bramy aplikacji. Utrzymuj
nasłuchiwacz zarządzania jako prywatny. Zweryfikuj zwykłe żądanie użytkownika
przez trasę publiczną oraz osobne sprawdzenie gotowości dla każdej zależności.

## Certyfikaty TLS {#tls-via-lets-encrypt}

Użyj dostawcy certyfikatów skonfigurowanego dla Twojego ruchu przychodzącego.
Po zmianie proxy potwierdź spoza hosta nazwę hosta, łańcuch certyfikatów oraz
ścieżkę odnawiania.

## Aktualizacja {#updating}

| Zmiana | Procedura |
| --- | --- |
| Kod aplikacji | [Przejrzyj i uruchom wydanie](./index.md#preview-the-change) |
| Tylko backend | Sprawdź [tożsamość roli i przekazanie](../omnitron/architecture.md#component-map) oraz zweryfikuj, czy generacje aplikacji przetrwały |
| Owner lub guardian | Przejrzyj definicje usług, czas przestoju, zachowane dane oraz plan powrotu przed zastąpieniem ról |

Jeśli połączenie zarządzające zostanie przerwane, [sprawdź istniejącą próbę](../omnitron/releases.md#remote-start-evidence)
przed wydaniem drugiej zmiany. Nowy owner może wymagać zweryfikowania lub
ponownej instalacji wybranych artefaktów aplikacji. Potwierdź wdrożenie po
stronie odbiorcy.

## Kopie zapasowe {#backups}

Sprawdź [harmonogram i rzeczywiste wyniki kopii zapasowych](../omnitron/cli.md#backups)
na demonie odpowiedzialnym za każdą bazę danych. Uwzględnij wolumeny zewnętrzne
w planie odzyskiwania. Samo przełączenie wydania nie przywróci zawartości bazy
danych.

## Flota wieloserwerowa {#multi-server-fleet}

Dla każdego hosta uruchom [zdalne sprawdzenia statusu](../omnitron/cli.md#check-a-running-node)
i zapisz bieżące role. Do zmian środowiska uruchomieniowego na zarejestrowanych
węzłach użyj [przepływu pracy Fleet](../omnitron/cli.md#fleet-operations).

## Monitorowanie {#monitoring}

Porównaj status usługi z wynikiem `omnitron stack status example test` dla
zarejestrowanego projektu i stosu. Sprawdź ten sam zakres czasu w logach
aplikacji oraz w dzienniku systemowym. Dla usług użytkownika uruchom następujące
polecenie.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Zapora sieciowa {#firewall}

Zinwentaryzuj rzeczywiste nasłuchiwacze oraz dozwolonych klientów na tym hoście.
Zweryfikuj, czy publicznie dostępny jest wyłącznie zamierzony punkt wejścia
oraz czy trasa zarządzająca działa z poziomu kontrolera.

## Lista kontrolna zabezpieczeń {#hardening-checklist}

- Sprawdź tożsamość usługi i uprawnienia do jej plików stanu oraz poświadczeń.
- Nie umieszczaj sekretów w archiwach aplikacji ani w logach.
- Zweryfikuj, czy zachowane środowisko uruchomieniowe i poprzednie wydanie są
  nadal dostępne.
- Przetestuj odzyskiwanie z danymi, które użytkownicy zapisaliby po wdrożeniu.

## Kiedy wybrać hosta Linux {#when-bare-metal-beats-dockerk8s}

Wybierz ten model, gdy Twój zespół zarządza hostem, pamięcią masową, ruchem
przychodzącym i odzyskiwaniem. Jeśli replikami aplikacji zarządza już scheduler,
użyj jego mechanizmów cyklu życia i kontroli kondycji dla tych obciążeń.

## Zobacz też {#see-also}

- [Lista kontrolna wdrożenia](./index.md)
- [Operacje na projektach i stosach](../omnitron/projects.md)
- [Kopie zapasowe i odzyskiwanie danych](../omnitron/cli.md#backups)
