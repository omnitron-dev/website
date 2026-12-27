---
sidebar_position: 5
id: "pl/deployment/bare-metal"
slug: "/pl/docs/deployment/bare-metal"
title: "Linux z systemd"
description: "Określ zakres usługi, przygotuj nadzór i zweryfikuj wydanie na hoście lub maszynie wirtualnej z systemem Linux."
locale: "pl"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Uruchamianie Omnitron w systemie Linux z systemd {#run-omnitron-on-linux-with-systemd}

Zacznij od konta usługi i katalogu jego instancji. Na istniejącym hoście
sprawdź bieżącą instalację przed zmianą jednostek, środowiska uruchomieniowego
lub wyboru aplikacji. Zachowaj bieżące kompilacje ról i identyfikatory wydań
aplikacji na potrzeby przywracania.

## Topologia {#topology}

W [trybie rezydentnym](../omnitron/architecture.md#component-map) systemd nadzoruje
procesy owner i guardian. Guardian nadzoruje backend. Owner uruchamia
procesy aplikacji, które mogą przetrwać zgodne przekazanie backendu.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Sprawdź rzeczywisty tryb za pomocą `omnitron status`. Samodzielny demon może mieć
pojedynczą usługę. Korzystaj z informacji o rolach raportowanych przez Twoją instalację.

## Wymagania wstępne {#prerequisites}

- Sprawdź [wymagania środowiska uruchomieniowego](../getting-started/installation.md#prerequisites)
  dla CLI oraz aplikacji.
- Wybierz konto i trwały katalog instancji. Używaj tej samej wartości
  `OMNITRON_HOME` podczas inspekcji tej instancji.
- Sprawdź dostępne miejsce na dysku dla nowego środowiska uruchomieniowego, zachowanego wydania i danych przywracania.
  Upewnij się, że konto usługi ma uprawnienia do odczytu konfiguracji aplikacji.

```bash
node --version
omnitron --version
omnitron service status
```

## Dostarczenie kompilacji {#ship-the-build}

Zbuduj i zakwalifikuj aplikację na zgodnym środowisku docelowym.
[Przygotuj wydanie](../omnitron/releases.md#deploy-a-qualified-release)
na kontrolerze i zweryfikuj jego odbiorcę. Wydanie aplikacji oraz
środowisko uruchomieniowe Omnitron mają osobne tożsamości i procedury aktualizacji.

## Wybór zakresu usługi {#systemd-unit}

| Zakres | Katalog jednostek | Granica operacyjna |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Zarządzane przez menedżera użytkownika konta usługi |
| `system` | `/etc/systemd/system/` | Instalacja na poziomie hosta z przeglądem administracyjnym |

Dla istniejącej instalacji rezydentnej z wybranym zamkniętym środowiskiem uruchomieniowym przygotuj
proponowane definicje usług w docelowym zakresie. Ten przykład wykorzystuje
menedżera użytkownika. Przygotowanie zapisuje plan i nie ingeruje w działające procesy.

```bash
omnitron service install --scope user --prepare
```

Sprawdź skróty środowiska uruchomieniowego, zakres i tożsamość instancji. Niezależnie wybrany
proces owner musi spełniać wymagania backendu. Zobacz [przygotowanie usługi i pary
systemowe](../omnitron/cli.md#omnitron-service-installuninstallstatus), aby poznać kroki dla
dedykowanego konta Linux oraz administratora.

## Włączanie i weryfikacja {#enable--start}

Dla powyższego zakresu użytkownika instalacja używa polecenia `omnitron service install --scope user`.
Instaluj dopiero po przejrzeniu planu i wykonaniu wymaganego zatrzymania.
Jeśli podczas przygotowania podano skrót procesu owner, podaj ten sam skrót podczas instalacji.
Zachowaj poprzedni plan oraz środowisko uruchomieniowe do momentu akceptacji.

Odczytaj wynik na tym samym koncie.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Dla zakresu systemowego sprawdź menedżera systemowego bez flagi `--user`. Dopasuj commity
ról owner, guardian i backend do planu. Wyjaśnij każdą brakującą lub nieaktualną obserwację
procesu owner przed wprowadzaniem zmian w aplikacjach.

## Konfiguracja bazy danych {#database-setup}

Zidentyfikuj bazę danych i wolumen używane przez każdą usługę. Porównaj bieżący
schemat z [historią migracji](../omnitron/releases.md#inspect-migration-provenance).
Przetestuj przywracanie na odizolowanej kopii przed zaakceptowaniem zmiany schematu.

## Odwrotne proxy {#reverse-proxy-nginx}

Skieruj publiczną nazwę hosta do docelowej bramy aplikacji. Zachowaj
prywatność punktu nasłuchującego warstwy zarządzania. Zweryfikuj zwykłe żądanie użytkownika przez trasę
publiczną oraz osobne sprawdzenie gotowości dla każdej zależności.

## Certyfikaty TLS {#tls-via-lets-encrypt}

Użyj dostawcy certyfikatów skonfigurowanego dla Twojego punktu wejścia (ingress). Potwierdź nazwę hosta,
łańcuch certyfikatów i ścieżkę odnawiania spoza hosta po każdej zmianie proxy.

## Aktualizacja {#updating}

| Zmiana | Procedura |
| --- | --- |
| Kod aplikacji | [Przegląd i uruchomienie wydania](./index.md#preview-the-change) |
| Tylko backend | Sprawdź [tożsamość ról i przekazanie](../omnitron/architecture.md#component-map) oraz zweryfikuj, czy generacje aplikacji przetrwają |
| Owner lub guardian | Przejrzyj definicje usług, czas przestoju, zachowane dane i plan powrotu przed zastąpieniem ról |

Jeśli połączenie zarządzające zostanie przerwane, [sprawdź istniejącą próbę](../omnitron/releases.md#remote-start-evidence)
przed wysłaniem kolejnej zmiany. Nowy proces owner może wymagać weryfikacji lub ponownej instalacji
wybranych artefaktów aplikacji. Potwierdź wdrożenie po stronie odbiorcy.

## Kopie zapasowe {#backups}

Sprawdź [harmonogram i rzeczywiste wyniki kopii zapasowych](../omnitron/cli.md#backups)
na demonie odpowiedzialnym za każdą bazę danych. Uwzględnij zewnętrzne wolumeny w
planie przywracania. Samo przełączenie wydania nie przywróci zawartości bazy danych.

## Flota wieloserwerowa {#multi-server-fleet}

Dla każdego hosta uruchom [zdalne sprawdzenia statusu](../omnitron/cli.md#check-a-running-node)
i zapisz bieżące role. Użyj [przepływu pracy Fleet](../omnitron/cli.md#fleet-operations)
do wprowadzania zmian środowiska uruchomieniowego na zarejestrowanych węzłach.

## Monitorowanie {#monitoring}

Porównaj status usługi z wynikiem `omnitron stack status example test` dla
zarejestrowanego projektu i stosu. Sprawdź ten sam przedział czasowy w logach
aplikacji oraz w dzienniku systemowym (journal). Dla usług użytkownika uruchom poniższe polecenie.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Zapora sieciowa {#firewall}

Zinwentaryzuj rzeczywiste gniazda nasłuchujące i dozwolonych klientów na tym hoście. Zweryfikuj, czy
publicznie dostępny jest wyłącznie docelowy punkt wejścia oraz czy trasa zarządzania
działa z poziomu kontrolera.

## Lista kontrolna zabezpieczeń {#hardening-checklist}

- Sprawdź tożsamość usługi oraz uprawnienia do jej plików stanu i danych uwierzytelniających.
- Nie umieszczaj sekretów w archiwach aplikacji ani w logach.
- Zweryfikuj, czy zachowane środowisko uruchomieniowe i poprzednie wydanie są nadal dostępne.
- Przetestuj przywracanie z uwzględnieniem danych, które użytkownicy zapisaliby po wdrożeniu.

## Kiedy wybrać hosta z systemem Linux {#when-bare-metal-beats-dockerk8s}

Wybierz ten model, gdy Twój zespół zarządza hostem, pamięcią masową, ruchem przychodzącym i
przywracaniem. Jeśli replikami aplikacji zarządza już harmonogram (scheduler), używaj jego mechanizmów
cyklu życia i kontroli kondycji dla tych obciążeń.

## Zobacz też {#see-also}

- [Lista kontrolna wdrożenia](./index.md)
- [Operacje na projektach i stosach](../omnitron/projects.md)
- [Kopie zapasowe i odzyskiwanie danych](../omnitron/cli.md#backups)
