---
sidebar_position: 5
id: "pl/deployment/bare-metal"
slug: "/pl/docs/deployment/bare-metal"
title: "Linux z systemd"
description: "Określ zakres usługi, przygotuj nadzór procesów i zweryfikuj wydanie na hoście lub maszynie wirtualnej z systemem Linux."
locale: "pl"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Uruchamianie Omnitron na Linuksie z systemd {#run-omnitron-on-linux-with-systemd}

Zacznij od konta usługi i katalogu jej instancji. Na istniejącym hoście sprawdź
bieżącą instalację przed zmianą unitów, środowiska uruchomieniowego lub wyboru
aplikacji. Zachowaj bieżące kompilacje ról oraz identyfikatory wydań aplikacji
na potrzeby odzyskiwania.

## Topologia {#topology}

W [trybie rezydentnym](../omnitron/architecture.md#component-map) systemd nadzoruje
procesy owner i guardian. Guardian nadzoruje backend. Owner uruchamia procesy
aplikacji, które mogą przetrwać zgodne przekazanie backendu.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Sprawdź rzeczywisty tryb za pomocą `omnitron status`. Samodzielny demon może
działać jako pojedyncza usługa. Korzystaj z informacji o rolach zgłaszanych przez
Twoją instalację.

## Wymagania wstępne {#prerequisites}

- Sprawdź [wymagania środowiska uruchomieniowego](../getting-started/installation.md#prerequisites)
  dla CLI i aplikacji.
- Wybierz konto oraz trwały katalog instancji. Używaj tej samej wartości
  `OMNITRON_HOME` podczas inspekcji tej instancji.
- Sprawdź miejsce na dysku dla nowego środowiska uruchomieniowego, zachowanego
  wydania oraz danych do odzyskiwania. Upewnij się, że konto usługi ma
  uprawnienia do odczytu konfiguracji aplikacji.

```bash
node --version
omnitron --version
omnitron service status
```

## Dostarczenie kompilacji {#ship-the-build}

Zbuduj i zakwalifikuj aplikację na kompatybilnym systemie docelowym.
[Przygotuj wydanie](../omnitron/releases.md#deploy-a-qualified-release)
na kontrolerze i sprawdź jego odbiorcę. Wydanie aplikacji oraz środowisko
uruchomieniowe Omnitron mają osobne tożsamości i procedury aktualizacji.

## Wybór zakresu usługi {#systemd-unit}

| Zakres | Katalog unitów | Granica operacyjna |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Zarządzana przez menedżer użytkownika przypisany do konta usługi |
| `system` | `/etc/systemd/system/` | Instalacja na poziomie hosta wymagająca przeglądu administracyjnego |

W przypadku istniejącej instalacji rezydentnej z wybranym zapieczętowanym
środowiskiem uruchomieniowym przygotuj proponowane definicje usług w docelowym
zakresie. Ten przykład wykorzystuje menedżer użytkownika. Przygotowanie zapisuje
plan i nie przerywa działających procesów.

```bash
omnitron service install --scope user --prepare
```

Sprawdź hasze środowiska uruchomieniowego, zakres oraz tożsamość instancji.
Niezależnie wybrany proces owner musi spełniać wymagania backendu. W przypadku
czystego hosta z systemem Debian lub Ubuntu x86-64 możesz opublikować
zweryfikowaną dystrybucję Linux x64 `v24.10.0` na kontrolerze za pomocą
`pnpm exec xec publish-initial-runtime` i uruchomić
**Nodes → Install Omnitron** w Console (co tworzy zablokowane konto `omnitron`
w `/var/lib/omnitron-node`, instaluje brakujące pakiety systemowe, włącza
systemd linger oraz oba unity w `/etc/systemd/system`, weryfikuje wszystkie
trzy role i rejestruje zarządzane aktualizacje bez konieczności posiadania Node,
npm ani repozytorium na hoście docelowym). Alternatywnie, aby ręcznie uruchomić
pusty host z systemem Linux jako rezydentnego węzła podrzędnego w trybie
systemowym z dedykowanym kontem, zainicjuj wyłącznie politykę rezydentnego
węzła podrzędnego (`omnitron service initialize-system-slave --check`, a następnie
`<review>`), uruchom `omnitron service install --scope system --prepare`,
opublikuj pierwszy prywatny rekord nadzoru (`omnitron service
publish-initial-system-plan --check`, a następnie `<review>`) i zleć
administratorowi root przegląd oraz instalację zatrzymanej pary unitów w
`/etc/systemd/system` za pomocą `omnitron service system-pair-initial
review|install|observe --publication <base64url>` w czystym środowisku. Na
nienaruszonym początkowym systemowym węźle podrzędnym bez Dockera i bez obciążeń
polecenie `omnitron health` zgłasza Dockera jako `not-required`, dopóki nie
zostanie wprowadzony Docker lub obciążenie; jeśli rootless Docker działa już dla
konta usługi, pierwsze przygotowanie systemowe zapisuje jego zweryfikowane
gniazdo `DOCKER_HOST`. Szczegóły dotyczące dedykowanego konta Linux oraz kroków
administratora znajdziesz w sekcjach [przygotowanie usług i pary
systemowe](../omnitron/cli.md#omnitron-service-installuninstallstatus) oraz
[dostarczanie systemu Linux](../omnitron/cluster.md#linux-system-delivery).

## Włączenie i weryfikacja {#enable--start}

Dla powyższego zakresu `user` instalacja używa polecenia
`omnitron service install --scope user`. Instaluj dopiero po przejrzeniu planu
i wykonaniu wszystkich wymaganych zatrzymań. Jeśli podczas przygotowania podano
hasz procesu owner, przekaż ten sam hasz podczas instalacji. Zachowaj poprzedni
plan i środowisko uruchomieniowe do momentu akceptacji.

Odczytaj wynik na tym samym koncie.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Dla zakresu `system` sprawdź menedżer systemowy bez flagi `--user`. Dopasuj
commity procesów owner, guardian i backend do planu. Wyjaśnij każdą brakującą
lub nieaktualną obserwację procesu owner przed wprowadzeniem zmian w aplikacjach.

## Konfiguracja bazy danych {#database-setup}

Zidentyfikuj bazę danych i wolumen używane przez każdą usługę. Porównaj aktywny
schemat z [historią migracji](../omnitron/releases.md#inspect-migration-provenance).
Przetestuj odzyskiwanie na odizolowanej kopii przed zaakceptowaniem zmiany
schematu.

## Odwrotne proxy {#reverse-proxy-nginx}

Skieruj publiczną nazwę hosta do docelowej bramy aplikacji. Punkt nasłuchujący
zarządzania pozostaw prywatny. Sprawdź zwykłe żądanie użytkownika przez trasę
publiczną oraz osobny test gotowości dla każdej zależności.

## Certyfikaty TLS {#tls-via-lets-encrypt}

Użyj dostawcy certyfikatów skonfigurowanego dla Twojego ruchu przychodzącego.
Po zmianie proxy potwierdź z zewnątrz hosta nazwę hosta, łańcuch certyfikatów
oraz ścieżkę odnawiania.

## Aktualizacja {#updating}

| Zmiana | Procedura |
| --- | --- |
| Kod aplikacji | [Przejrzyj i uruchom wydanie](./index.md#preview-the-change) |
| Tylko backend | Sprawdź [tożsamość ról i przekazanie](../omnitron/architecture.md#component-map) oraz potwierdź, że generacje aplikacji przetrwały |
| Owner lub guardian | Przejrzyj definicje usług, czas przestoju, zachowane dane oraz plan powrotu przed zastąpieniem ról |

Jeśli połączenie zarządzające zostanie przerwane, [sprawdź istniejącą próbę](../omnitron/releases.md#remote-start-evidence)
przed wysłaniem drugiej zmiany. Nowy proces owner może wymagać weryfikacji lub
ponownej instalacji wybranych artefaktów aplikacji. Potwierdź wdrożenie po
stronie odbiorcy.

## Kopie zapasowe {#backups}

Sprawdź [harmonogram i rzeczywiste wyniki kopii zapasowych](../omnitron/cli.md#backups)
na demonie odpowiedzialnym za każdą bazę danych. Uwzględnij zewnętrzne wolumeny
w planie odzyskiwania. Samo przełączenie wydania nie przywróci zawartości bazy
danych.

## Flota wieloserwerowa {#multi-server-fleet}

Dla każdego hosta uruchom [zdalne testy statusu](../omnitron/cli.md#check-a-running-node)
i zapisz bieżące role. Użyj [przepływu pracy Fleet](../omnitron/cli.md#fleet-operations)
do zmian środowiska uruchomieniowego na zarejestrowanych węzłach.

## Monitorowanie {#monitoring}

Porównaj status usług z wynikiem `omnitron stack status example test` dla
zarejestrowanego projektu i stosu. Przejrzyj ten sam przedział czasu w logach
aplikacji oraz w dzienniku systemowym. Dla usług użytkownika uruchom następujące
polecenie.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Zapora sieciowa {#firewall}

Zinwentaryzuj rzeczywiste porty nasłuchujące i dozwolonych klientów na tym hoście.
Upewnij się, że publicznie osiągalny jest wyłącznie zamierzony punkt wejścia
oraz że trasa zarządzania działa z poziomu kontrolera.

## Lista kontrolna zabezpieczeń {#hardening-checklist}

- Sprawdź tożsamość usługi oraz uprawnienia do jej plików stanu i poświadczeń.
- Nie umieszczaj sekretów w archiwach aplikacji ani w logach.
- Potwierdź, że zachowane środowisko uruchomieniowe i poprzednie wydanie są nadal dostępne.
- Przetestuj odzyskiwanie z użyciem danych, które użytkownicy zdążyliby zapisać po wdrożeniu.

## Kiedy wybrać host z systemem Linux {#when-bare-metal-beats-dockerk8s}

Wybierz ten model, gdy Twój zespół zarządza hostem, pamięcią masową, ruchem
przychodzącym i odzyskiwaniem. Jeśli replikami aplikacji zarządza już scheduler,
użyj jego mechanizmów cyklu życia oraz kontroli kondycji dla tych obciążeń.

## Zobacz także {#see-also}

- [Lista kontrolna wdrożenia](./index.md)
- [Operacje na projektach i stosach](../omnitron/projects.md)
- [Kopie zapasowe i odzyskiwanie danych](../omnitron/cli.md#backups)
