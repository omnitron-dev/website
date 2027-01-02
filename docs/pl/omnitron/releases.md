---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, potwierdzaj stan na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego aplikacji. Proces budowania uruchamia się w czystych klonach repozytoriów i przechowuje wyniki bramek weryfikacyjnych, artefakty oraz manifest.

## Lokalne programowanie SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przydziel runnerowi budowania osobne poświadczenia tylko do odczytu. Przed utworzeniem wydania zweryfikuj, czy przypięte wersje są dostępne.

Zapisz w commicie dokładne wersje platformy w katalogu pnpm oraz wynikowy plik lockfile rejestru. W przypadku lokalnej kopii roboczej frameworka polecenie `omnitron sdk init` przygotowuje niewielki hook pnpm dla repozytorium konsumenckiego. Zatwierdź ten hook i jego zaktualizowany plik lockfile. Zatrzymaj aplikacje działające z drzewa roboczego przed przełączeniem zainstalowanych w nich zależności. Z poziomu przestrzeni roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we wszystkich importerach przestrzeni roboczej. Prywatny profil w katalogu `.omnitron/dev-sdk` dostarcza lokalne nadpisania oraz plik blokady pnpm dla standardowych instalacji, poleceń testowych i środowisk IDE. Pozostaw to polecenie uruchomione podczas edycji platformy. Obserwuje ono zmiany w źródłach, czeka na pomyślne zakończenie budowania, a następnie odświeża powiązane uruchomione aplikacje, które mają włączoną politykę obserwowania we wskazanym stosie lokalnym. Frontend oparty na Vite może serwować zbudowane moduły wybranych pakietów przez swoją standardową ścieżkę HMR. Pomiń flagę `--stack`, aby samodzielnie zarządzać przeładowywaniem aplikacji. Użyj `--no-watch`, aby zainstalować profil osobno. Pracę wznowisz poleceniem `omnitron sdk dev --stack dev`. Zapisany wybór pozostaje zachowany, jednak obserwator działa na pierwszym planie: kończy pracę wraz z zakończeniem tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna od kopii zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić dokładnie poprzednią zawartość bajtową SDK bez ponownego budowania ani rozwiązywania zależności. Umieść pamięć podręczną na woluminie deweloperskim z ilością wolnego miejsca wystarczającą na zgłoszoną liczbę zachowywanych bajtów. Jawne jednorazowe przebudowanie lub uruchomienie na podstawie zatwierdzonego przeglądu również zachowuje kopię odzyskiwania, gdy dany wybór jest już aktywny. Trafienie w pamięci podręcznej Turbo nadal może zastąpić pliki w katalogu wyjściowym.

Dla drzew `node_modules` o rozmiarze `8 MiB` lub większym migawki odzyskiwania trybu deweloperskiego i rejestrowego korzystają z **formatu obrazu odzyskiwania SDK 1** — dwóch prywatnych plików (`data` jako strumień sekwencyjny oraz `index` zapisujący skróty SHA-256 poszczególnych stron, skróty plików, uprawnienia, znaczniki czasu, katalogi i linki symboliczne). Przywracanie migawek w formacie 1 wymaga interfejsu CLI obsługującego format obrazu 1 (wcześniejsze migawki katalogowe pozostają możliwe do odczytania). `omnitron sdk dev --prepared` odczytuje działającą instalację i obraz odzyskiwania współbieżnie, `preflightRuntimeRegistrySdks` z góry sprawdza status Git, weryfikuje współbieżnie do trzech niezależnych katalogów głównych SDK (`REGISTRY_PROJECT_CONCURRENCY = 3`), ponownie sprawdzając powiązania rejestracyjne między projektami równorzędnymi po każdym zakończeniu i przed uruchomieniem każdego nowego slotu, współdzieli między czytelnikami deterministyczne wyniki parsowania archiwów (`archiveScope`) oraz pozwala długim przejściom po katalogach dynamicznie pożyczać bezczynne wątki robocze na granicach przebiegów (gdy pozostało `>= 128` wpisów) w miarę kończenia się krótszych kontroli.

Począwszy od Omnitron 0.4.13, każdy wiersz postępu SDK podaje nazwę następnej fazy oraz czas trwania ukończonej fazy wraz z łącznym czasem wykonania. Faza inwentaryzacji mierzy wybrane pliki. Faza zachowywania kopiuje je i sprawdza kopie. Faza weryfikacji ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania. Raportowana liczba MiB obejmuje zależności i wygenerowane pliki wyjściowe.

Odczyty plików, sprawdzanie danych wejściowych, obliczanie skrótów potwierdzeń, weryfikacja archiwów i niezależne kopiowania działają z ograniczoną współbieżnością (równoległe kopiowanie sąsiednich drzew we współdzielonych kolejkach, przerywalne obliczanie skrótów w wątkach roboczych dla większych drzew oraz współdzielony budżet deskryptorów plików podczas weryfikacji zainstalowanych archiwów frameworka). Wiersze postępu raportują ukończone zwykłe pliki, linki symboliczne i logiczne MiB najwyżej raz na 2 sekundy w trakcie fazy `retain` oraz raz w trakcie `verify` (uwzględniając bajty logiczne wraz z odrzuconymi kandydatami pamięci podręcznej i sklonowanymi plikami, a nie fizyczne zajęcie dysku). Dowód zapisuje zawartość, uprawnienia i linki symboliczne w deterministycznej kolejności. Jeśli kopiowanie się nie powiedzie, wszystkie aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego katalogu roboczego. Odzyskiwanie odrzuca zewnętrzne modyfikacje oraz przerwany zapis, którego właściciela nie można ustalić. Przed odzyskiwaniem zatrzymaj konsumentów źródeł; przekroczenie limitu czasu nie dowodzi, że poprzedni proces zapisujący się zatrzymał.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw potwierdź, że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj nowy przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego skrót obserwatorowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i zleca jedno uruchomienie odpowiadające temu zatrzymaniu. Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź zostanie utracona, sprawdź raportowany stan przed ponowną próbą. Aplikacje samodzielnie zarządzające swoim HMR (`watch: false`) są raportowane osobno. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie objęte przeglądem.

`omnitron --json sdk status` raportuje aktywne źródło pochodzenia oraz liczbę zweryfikowanych importów. Dodaj `--explain`, aby uzyskać diagnostykę offline porównującą lokalne metadane rejestru, rewizję i drzewo kopii roboczej, plik lockfile oraz dane wejściowe, rozwiązane wersje SDK i `previous.identity` (oznaczając starsze potwierdzenia z systemu macOS jako `device-changed-without-uuid` — nowe potwierdzenia na macOS wiążą UUID woluminu APFS z i-węzłem, dzięki czemu ponowne montowania pozostają weryfikowalne, a `verifyPreparedRegistryInputs` obsługuje migrację ze starszych potwierdzeń opartych na numerze urządzenia) bez kontaktowania się z właścicielem wykonania (`admission: "not-checked"`). Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia względem bieżących generacji właściciela, w tym łańcuchy zaakceptowanych aktualizacji środowiska uruchomieniowego `local-sync` weryfikowane za pośrednictwem punktu odniesienia `registrySdk` tylko do odczytu, zapisanego podczas objętego przeglądem przygotowania lokalnego środowiska uruchomieniowego (który rozwiązuje granicę `registeredPath` prowadzącą przez link do jej fizycznego katalogu `root` i nigdy nie modyfikuje potwierdzeń instalacji ani nie autoryzuje wyboru czy odzyskiwania SDK). Aby potwierdzić jedno nowe uruchomienie w trybie `preserve` (lub zmianę ograniczoną do zadeklarowanych plików `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez naruszania innych stosów, uruchom `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]` (lub `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`). Rewizje repozytorium konsumenckiego w `sdk reattest` oraz przejściach SDK akceptują pełne identyfikatory obiektów Git zapisane małymi literami w formacie **SHA-1 (40 znaków szesnastkowych)** lub **SHA-256 (64 znaki szesnastkowe)** zgodnym z `--show-object-format=storage` — skrócone hashe i tagi są odrzucane, obie kopie robocze w przejściu lub przeglądzie statycznym muszą używać tego samego formatu obiektów konsumenta, a rewizje frameworka i środowiska uruchomieniowego (`--omni-commit`, `--reader-commit`, `framework`) pozostają 40-znakowym SHA-1. Podczas inspekcji równorzędnych projektów lokalnych, które przypinają inną wersję pnpm w trakcie `sdk registry --prepare/--check/--review`, ustaw `OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę do pliku wykonywalnego pnpm. Podczas **pierwszego** przejścia rejestrowego o określonym zakresie (`omnitron sdk registry --previous-registry-artifacts --stack <name>` z flagą `--prepare` lub `--prepared --start-stopped` oraz bez wcześniejszego potwierdzenia uruchomienia SDK) planer może zachować jedną dokładnie określoną, zatwierdzoną w repozytorium łatkę `@omnitron-dev/prism@<semver>` w `patches/<name>.patch` (zwykły blob Git `<= 1 MiB`, wskazywany przez `pnpm-workspace.yaml` i przypięty skrótem SHA-256 w pliku lockfile) na potrzeby wycofania zmian po ścisłej weryfikacji w pamięci dokładnych zamian tekstowych ze znakami końca linii LF w maksymalnie 16 plikach `dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` łącznie); zweryfikowana łatka pojawia się w polu `plan.before.rollbackPatch` (objętym skrótem przeglądu), natomiast kandydujące wydanie musi przejść na inną wersję `@omnitron-dev/prism` oraz inny commit frameworka bez **żadnych** łatek `@omnitron-dev/*`. Zobacz [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md). Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające dystrybucji zapisanej w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje oraz skróty SHA-512 są zgodne z zamrożonym plikiem lockfile rejestru. |
| Zatwierdzone w repozytorium archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, skróty w pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego źródła podczas budowania wydań. W przypadku wydania typu vendored przekaż pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe w celu odtworzenia kompilacji. Builder sprawdza archiwa przed zainstalowaniem projektu. Jeśli przełączenie dystrybucji zostało przerwane, użyj `omnitron sdk recover`.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje plik `omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii roboczej, a następnie stosuje deklaracje z pliku ekosystemu, nadając im pierwszeństwo w przypadku kolizji nazw. Z tej rozwiązanej mapy korzystają wybór artefaktów, programy migracji baz danych oraz statyczne pliki bramy. Nieprawidłowy plik stosów zatrzymuje budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe repozytorium w wybranym commicie i odczytuje tę konfigurację z jej zarejestrowanej ścieżki. Rozpoczynając od niej, wyszukuje w górę, aż do katalogu głównego repozytorium, najbliższy zatwierdzony plik `pnpm-lock.yaml`. Katalog tego pliku lockfile odpowiada za instalację zależności, budowanie przestrzeni roboczej i bramki weryfikacyjne. Zagnieżdżona konfiguracja może współdzielić plik lockfile monorepo. Manifest zapisuje jej ścieżkę względną w polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji rozruchowej. Podczas pakowania builder rozwiązuje jego publiczny punkt wejścia wewnątrz grafu zainstalowanej aplikacji. Zależność Titan dostarczana wyłącznie przez nadrzędną przestrzeń roboczą powoduje niepowodzenie tej weryfikacji jeszcze przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka, używając zatwierdzonych w repozytorium plików lockfile oraz przypiętego w nich menedżera pakietów. Znacznik czasu kompilacji w czystym pakiecie frameworka odpowiada czasowi commita; rekord wydania zapisuje natomiast rzeczywisty czas wykonania budowania. Eksport źródeł bez metadanych Git może przekazać wartość `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych na potrzeby znacznika czasu kompilacji. CI porównuje skrót SHA-256 dwóch niezależnie skompilowanych i spakowanych archiwów oraz weryfikuje, że zmiana zawartości pliku lub uprawnień do wykonywania zmienia ten skrót.

Identyczne skróty archiwów identyfikują dostarczone bajty. Same w sobie nie identyfikują jednak uruchomionego procesu ani nie dowodzą, że natywne zależności zbudowane dla systemu macOS uruchomią się na Linuksie. Podczas sprawdzania stosu korzystaj z potwierdzenia uruchomienia oraz środowiska uruchomieniowego maszyny docelowej.

### Wybór miejsca przechowywania kompilacji {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów oraz czyszczenie korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez jej ustawienia wydania znajdują się w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną w środowisku zarówno kontrolera, jak i interfejsu CLI, aby umieścić kopie robocze źródeł, zainstalowane zależności budowania, logi oraz artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku do budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna i katalog musi już istnieć. Niedostępność dysku powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej ścieżki montowania ani nie przełącza się awaryjnie na dysk systemowy. Tymczasowe wyniki budowania korzystają z unikalnego prywatnego katalogu w głównym katalogu plików tymczasowych systemu operacyjnego (`TMPDIR` na macOS/Linux, `TEMP`/`TMP` na Windows). Każdy proces potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd oraz anulowanie powodują jego usunięcie. Nagłe przerwanie procesu budowania może pozostawić dane robocze. Utrzymuj krótką ścieżkę do katalogu plików tymczasowych, gdy testy tworzą gniazda Uniksa. Flaga `--keep-source` zachowuje kopie robocze źródeł, ale nie pliki tymczasowe.

Wybór pamięci masowej należy do hosta. Nadpisania zmiennych środowiskowych na poziomie pojedynczego budowania nie mogą zmienić tych ścieżek. Zmiana katalogu nie migruje istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje oraz skoordynuj ewentualne przeniesienie z aktywnymi procesami budowania i wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie w ramach swojej standardowej aktywacji objętej przeglądem.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii roboczej, używając docelowej wersji Node
oraz wersji pnpm przypiętej przez projekt. Zachowaj `verifyDepsBeforeRun: error`.
Link symboliczny do całego katalogu `node_modules` innej kopii roboczej
ponownie wykorzystuje również jej stan przestrzeni roboczej oraz linki; same
zgodne pliki blokady nie sprawiają, że staje się on instalacją bieżącej kopii
roboczej. Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. W świeżej kopii roboczej uruchom zadeklarowane sprawdzenia
projektu w standardowy sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już wszystkie
wymagane pakiety. Brakujący pakiet oznacza niespełnione wymaganie wstępne.
Zachowaj w niezmienionym stanie plik blokady, kontrole integralności archiwów
oraz dozwolone skrypty budowania. Bezpośrednie uruchomienie docelowego pliku
binarnego testów może pomóc w zdiagnozowaniu błędu, ale nie dowodzi, że
standardowy punkt wejścia menedżera pakietów zakończył się powodzeniem.
Zależności natywne muszą odpowiadać wybranej wersji Node, systemowi operacyjnemu
i architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas danego uruchomienia.
Na potrzeby wydania zatwierdź docelowy kod źródłowy i użyj istniejącego
narzędzia budującego. Tworzy ono świeże klony, instaluje zależności z
zamrożonego pliku blokady oraz zapisuje zadeklarowane bramki i artefakty. W
przypadku dołączonych do repozytorium archiwów frameworków dostarcz ich pełną
rewizję źródłową oraz lokalne repozytorium, które ją zawiera; narzędzie
budujące odtwarza i weryfikuje ich bajty. Odtwarzanie wykonuje zadeklarowane
przez framework polecenie `pnpm run build`, wraz ze wszystkimi pomocniczymi
krokami generowania/deklaracji, przy wyłączonym odczycie z pamięci podręcznej
Turbo. Nie zastępuje go częściową listą zadań. Wynik musi zgadzać się z sumą
SHA-512 każdego zatwierdzonego archiwum przed instalacją aplikacji lub
uruchomieniem bramek. Lokalne repozytorium Git jest obsługiwanym źródłem i nie
wymaga wypychania zmian.

Bieżące kompilacje pakietów SDK rozwiązują kompilator na podstawie pliku
blokady przestrzeni roboczej. W przypadku historycznej wersji SDK zachowaj
narzędzia budowania wymagane przez tę rewizję w zmiennej `PATH` odizolowanego
narzędzia budującego. Jeśli jej skrypty budowania wywołują `npx`, dołącz
narzędzie CLI npm dostarczane razem z przypiętą dystrybucją Node.js. Przed
kwalifikacją pełnego wydania uruchom zadeklarowaną kompilację pakietu w tym
samym obrazie, z tą samą zmienną `PATH` i polityką sieciową. Potwierdzenie
pełnej kompilacji identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje i wyniki kwalifikacji z
dala od rejestru działającego kontrolera. Utwórz świeży katalog dla danej próby,
pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający plik `omnitron.config.ts`, który może być
zagnieżdżony w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w pliku
`package.json` przestrzeni roboczej albo w istniejącym pliku `scripts/gates.mjs`
(który musi być zwykłym obiektem blob Git w przypiętym commicie) — nigdy w obu
miejscach naraz. Opcjonalne pole `omnitron.release.gateTimeoutMinutes` mapuje
zadeklarowane nazwy `omnitron.release.gates` na limity czasu wyrażone w pełnych
minutach (`1..1440`, domyślnie `120` minut, zapisywane w każdym
`GateOutcome.timeoutMs`). Narzędzie budujące weryfikuje w `package.json` nazwy
bramek, limity czasu, wejścia Git `omnitronEsbuildRecovery` i treści skryptów —
a także obecność i typ pliku `scripts/gates.mjs` — względem przypiętego commita
Git po instalacji i przed **każdym** skryptem bramki, aby hooki cyklu życia nie
mogły zmienić polityki bramek po pobraniu kodu. Jeśli nie ma żadnej z tych
deklaracji, manifest zapisuje `not-run`; sam artefakt nie stanowi dowodu na
przejście testów. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, a nie testowe
bazy danych, porty aplikacji czy usługi zewnętrzne. Skonfiguruj je osobno na
potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Zweryfikowane wydanie zachowuje produkcyjny graf zależności zainstalowany z
zamrożonego pliku blokady. Ponowne użycie kompilacji wylicza skrót z efektywnych
reguł nadpisywania pnpm, ich kolejności oraz zawartości lokalnych archiwów
nadpisań. Pliki kwalifikowane wersją, aliasy, selektory zależne od pakietu
nadrzędnego i usunięcia zależności uczestniczą zatem w tej samej tożsamości
kompilacji bez konwersji na reguły innego menedżera pakietów. Zmiana bajtów
archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczna kopia robocza
pod inną ścieżką tymczasową tego nie powoduje. Lokalne archiwa nadpisań muszą
pozostawać wewnątrz wybranej przestrzeni roboczej i zachować swoje zweryfikowane
bajty.

Pakiet źródeł możliwy do zainstalowania przez npm jest innym rodzajem wyniku.
Obsługiwane w nim formy nadpisań są węższe. W szczególności zapis
`parent>child` w pnpm dotyczy bezpośredniego pakietu podrzędnego, podczas gdy
zagnieżdżone nadpisanie w npm obejmuje również głębszych potomków. Omnitron
odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej zakres działania.
Lokalne archiwa kwalifikowane wersją również wymagają ścieżki zweryfikowanego
wydania:

```bash
omnitron release build <project>
```

Pakuje ono zweryfikowany zainstalowany graf dla wybranego celu. Nie łagodzi ono
kontroli kodu źródłowego, pliku blokady, archiwów ani kontroli dopuszczenia
środowiska uruchomieniowego. Zobacz natywną
[semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publiczną informacją o pochodzeniu kompilacji w
CLI, Console i eksportowanych manifestach. Do uwierzytelniania używaj pomocnika
poświadczeń Git lub agenta SSH. Kompilacje wydań odrzucają zdalne adresy URL
zawierające informacje o użytkowniku HTTP, hasła, parametry zapytania lub
fragmenty jeszcze przed sklonowaniem repozytorium czy zapisaniem tych adresów.
Zwykłe nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają
obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako
**nieprawidłowy manifest** z bezpiecznym powodem odrzucenia; nie jest
przedstawiany jako nieukończona kompilacja. Katalog wstrzymuje jego surowe
metadane, w tym osadzone manifesty producenta. Kontrola dopuszczenia weryfikuje
te same tożsamości bez zmieniania ich przypiętych bajtów. Przywróć
zweryfikowany oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem
niezawierającym poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację w kontrolerze z poziomu CLI lub **Wydania → Zbuduj** w Console. Oba interfejsy przesyłają zadanie do tej samej usługi Netron. Zwrócony identyfikator zadania oznacza tę pracę we wszystkich klientach. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty budowania oraz obsługę publikacji. Okno dialogowe budowania w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym narzędziem budującym. Różne projekty mogą być budowane równocześnie. Zduplikowane zgłoszenie jest odrzucane ze wskazaniem istniejącego identyfikatora zadania. Użyj tego identyfikatora, aby śledzić zadanie lub je anulować. Kontroler uruchamia domyślnie maksymalnie dwie kompilacje lub jedną na maszynie budującej z jednym procesorem. Ustaw `releaseBuildConcurrency` w konfiguracji instancji, aby dopasować tę wartość do zasobów CPU, pamięci, dysku oraz usług testowych. Kolejne projekty czekają w kolejności zgłoszenia. Anulowanie zadania w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródłowy, dzienniki, grupy procesów i sygnał anulowania.

Zadania w kolejce oraz uruchomione pojawiają się w widoku **Wydania** danego projektu. Globalna przestrzeń robocza pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Osoby z rolą przeglądającego mogą sprawdzać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych, pomijając ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone zadanie jest oznaczane jako przerwane i pozostaje dostępne do inspekcji. Aby ponowić próbę, utwórz nowe zgłoszenie.

#### Wdrożenie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie odpowiadającej środowisku docelowemu, w tym plikowi wykonywalnemu Node, ABI oraz bibliotece libc. Uruchamiany na pierwszym planie punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany po dotarciu wszystkich bajtów. Obecne komponenty zapisujące adresują każdy ładunek według jego skrótu SHA-256 i zatwierdzają indeks w formacie 2 przy użyciu warunkowego żądania S3 PUT. Równolegle publikujące procesy z różnymi kompilacjami pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tej samej kompilacji są scalane z bieżącym indeksem. Komponenty odczytujące weryfikują każdy ładunek i manifest przed instalacją wydania.

Przed włączeniem zapisu w formacie 2 zaktualizuj kontrolery, które publikują dane we współdzielonym magazynie lub z niego pobierają. Obecne komponenty odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne nagłówki ETag.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we współdzielonym magazynie**, gdy kontroler zgłasza skonfigurowany cel publikacji. Oba klienty przesyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek i zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj polecenia `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowana maszyna budująca może nadal uruchamiać kompilację na pierwszym planie i publikować swój zweryfikowany katalog za pomocą `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa w trybie tylko do odczytu. Opcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i powtarza kontrolę dopuszczenia dla środowiska docelowego. Etap przygotowania umieszcza również zainstalowane archiwa w obszarze przygotowawczym dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony na potrzeby analizy. Jawne wywołanie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI oraz Console wyświetlają zmieniające się obserwacje węzłów i aplikacji dla wybranego projektu, stosu i wydania. Okno dialogowe pozwala otworzyć stos, gdy wykonanie nadal trwa. Ukończony transfer ani niedostępny strumień postępu nie rozstrzygają wyniku uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia i gotowość aplikacji. Wycofanie wydania korzysta z poprzedniego zweryfikowanego wydania poprzez te same operacje dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt odzyskiwania specyficzny dla stosu, gdy migracja zmienia utrwalone dane.

Sloty budowania i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają maksymalnie pięć minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` na wartość od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt dostępu. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i zajmujący go stos. Pozostałe przejęte węzły są na czas oczekiwania zwalniane. Nowa kontrola dopuszczenia poprzedza pierwszą mutację po wystąpieniu konfliktu dostępu. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Aby uzyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice odpowiedzialności i scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój macierzysty pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; mapa `migrationPrograms` identyfikuje jawnie zadeklarowane moduły
wejściowe, w tym rejestry, których nazwy plików nie zawierają słowa
`migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, blob Git i skrót SHA-256,
a także skompilowaną ścieżkę oraz skrót SHA-256 z rzeczywistego spakowanego
domknięcia. Narzędzie budujące używa tej samej własności baz danych i nadpisań
stosów co proces wdrożenia. Z opcją `--for <stack>` zapisuje deklaracje tego
konkretnego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca
sprzeczne powiązania. Weryfikuje fizyczne pliki i zatwierdzone bajty źródłowe
bez wykonywania kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr
może się zmieniać przy dodawaniu migracji; jego odcisk jest niezależny od
niezmiennej mapy plików migracji. Współdzielony runner Kysera nadal odpowiada
za porównywanie treści zastosowanych migracji z historią bazy danych.
Zaimportowane aplikacje zachowują zapisy producenta. Brakujące zapisy
w starszym artefakcie oznaczają stan **nieznany**, a pusta mapa plików migracji
nie dowodzi braku programów migracyjnych.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą sprawdzać skompilowane moduły, natywne pliki binarne lub
zasoby statyczne w trybie offline:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Wartość `trustedManifestSha256` należy pobrać z przejrzanego wyboru wydania,
niezależnie od sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego
pierwotnego producenta i cel wykonania, zweryfikowane domknięcie oraz rozmiar
i skrót SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za
pomocą `releasesRoot`.

Inspekcja wykorzystuje ponownie ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje cel wykonania inny niż maszyna
wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia
właściciela ani nie rejestruje instalacji. Żądane pliki muszą być fizycznymi
zwykłymi elementami archiwum. Obliczanie skrótów odbywa się strumieniowo; opcja
`includeContents` pozwala włączyć dołączanie zawartości do maksymalnie 4 MiB
na plik i 16 MiB na żądanie. Poza punktem wejścia uruchomienia można zażądać
maksymalnie 64 plików. Prywatne kopie robocze są usuwane zarówno w przypadku
powodzenia, jak i błędu. Nadal obowiązują dotychczasowe limity zasobów
weryfikatora pełnego drzewa.

Dowodzi to integralności względem zaufanego manifestu, lecz nie uprawnienia do
wdrożenia, zaliczenia bramek wydania, poprawności działania aplikacji ani
bezpieczeństwa migracji. Starsze archiwum bez zapisanego skompilowanego punktu
uruchomienia, domknięcia lub celu wykonania zostaje odrzucone. Współdzielony
loader weryfikuje wszystkie archiwa w wybranym wydaniu, więc brakujący lub
uszkodzony siostrzany artefakt również powoduje odrzucenie inspekcji.

### Dopasowanie celu wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera skompilowany kod, zależności
produkcyjne, zainstalowane pakiety opcjonalne oraz rozwiązane zależności
równorzędne (peers). Buduj je przy użyciu docelowego systemu operacyjnego,
architektury, pliku binarnego Node i biblioteki libc. Polecenie
`omnitron release show <release>` oraz widok **Releases → Built with**
wyświetlają cel wykonania. Starsze manifesty wyświetlają *Target not recorded*
(cel nie został zapisany). Wyjście JSON zawiera również skrót pliku
wykonywalnego Node.

Aplikacja jest właścicielem kompletnego zestawu SDK oraz adaptera bootstrap.
Zarówno lokalna, jak i zdalna instalacja zachowuje ten sam zarchiwizowany graf
zależności: bajty pakietów, zależności równorzędne (peers), zależności
opcjonalne i tożsamości modułów pozostają dokładnie takie, jakie zostały
dopuszczone podczas budowania. Niezależnie aktualizowany właściciel zapewnia
nadzór nad procesami i konkretny plik wykonywalny Node; nie zastępuje pakietów
Titan ani Omnitron należących do aplikacji. Commit SDK aplikacji i commit
właściciela są odrębnymi tożsamościami i mogą się różnić.

Obie ścieżki korzystają z tego samego ograniczonego rozpakowywania archiwum
i weryfikacji domknięcia. Przed uruchomieniem weryfikują skrót i rozmiar
archiwum, skompilowany punkt wejścia uruchomienia, prywatny graf pakietów,
kompletny ładunek (payload), cel wykonania oraz dozwolone opcje Node.
Zweryfikowane dostarczanie odbywa się offline, bez instalowania zależności ani
ponownego wiązania grafu. Niezgodność powoduje odrzucenie operacji wraz
z podaniem przyczyny; zamiast modyfikować zainstalowane archiwum, przebuduj
je dla wymaganego celu wykonania lub napraw zadeklarowane dane wejściowe.

Zdalne dopuszczenie i zweryfikowane dostarczanie korzystają z tej samej
uwierzytelnianej natywnej sondy właściciela. Weryfikuje ona zarejestrowanego
nadzorcę, działający proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydującego wykonania 1 w Netron. Sonda mierzy cel
wykonania za pomocą rzeczywistego pliku wykonywalnego Node używanego przez
właściciela, niezależnie od kontrolera i powłoki logowania SSH. Dopuszczenie
porównuje platformę, architekturę, wersję Node, natywne ABI, skrót SHA-256
pliku wykonywalnego oraz bibliotekę libc z producentem każdego artefaktu.
Zgodny commit frameworka nie może zastąpić tego dowodu; różne commity
frameworka są dopuszczalne.

Odbierający backend dostarcza ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego; właściciel dostarcza powiązanie wykonania. Przed
dostarczeniem, rejestracją i uruchomieniem sprawdzane są identyfikator
właściciela (ID), PID oraz epoka kontrolera. Nieznany protokół, sprzężony
demon lub zmienione uprawnienie (grant) powoduje odrzucenie operacji.
Sprawdzenia te zachowują istniejące wymagania dotyczące ról i izolacji
odbiorców (fencing); nie stanowią one transakcji rozproszonej między węzłami.
Starszy właściciel może uruchamiać własne zgodne SDK aplikacji bez
deklarowania nowszych możliwości potwierdzania uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi
odpowiadać wartości zapisanej w archiwum. Dodatkowych ścieżek modułów,
loaderów ani modułów preload nie można poświadczyć. Weryfikacja bootstrapu
wydania sprawdza drzewa Git w ograniczonych partiach, weryfikacja zamrożonej
aplikacji oblicza `treeSha256` w jednym przebiegu (a klasyczne uruchomienia
pomijają zbędną weryfikację przed introspekcją), natomiast po uruchomieniu
właściciel weryfikuje punkt wejścia aplikacji, środowisko uruchomieniowe oraz
zainstalowane drzewo plików. Potwierdzenie uruchomienia pozwala CLI i Console
odróżnić historię dostarczania od wydania faktycznie uruchomionego w procesie.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa osobne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia na odbiorniku, liczbę aktywnych aplikacji (online) oraz stan zdrowia aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę o ograniczonym zakresie z węzła odbierającego. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu (timeout), utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać liczbę aktywnych aplikacji (online). Surowe wyjście CLI pozostaje na węźle odbierającym.

Przygotowanie infrastruktury (provisioning) może poczekać do dwóch minut, gdy jedynymi nieukończonymi sprawdzeniami są pierwsze sondy stanu zdrowia (health probes) w środowisku Docker. Przed instalacją aplikacji weryfikuje ono te same tożsamości kontenerów oraz kompletny wynik przygotowania infrastruktury.

### Przypinanie lokalnego stosu {#pin-a-local-stack}

Lokalny stos może przechowywać kod aplikacji oddzielnie od kopii roboczej
dewelopera. Wybrane dla niego wydanie identyfikuje archiwum i manifest używane
przy przyszłych uruchomieniach. Konfiguracja zarejestrowanego projektu nadal
dostarcza katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę.
Stos, który nigdy nie wybrał wydania, nadal uruchamia się ze swojego drzewa
roboczego.

Dopuszczenie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać sąsiednich konfiguracji lub współdzielonych plików
w dowolnym miejscu tego samego repozytorium; pliki te oraz dostarczane katalogi
konfiguracyjne biorą udział w sprawdzeniu. Zarówno użyte dowiązanie
symboliczne, jak i jego rozwiązany cel uczestniczą w weryfikacji: zmiana samego
dowiązania nie może po cichu wybrać innej konfiguracji o identycznej bieżącej
zawartości bajtowej. Każde użyte dowiązanie musi być śledzone, w tym również
dowiązania w ścieżkach katalogów; jego rozwiązany cel musi pozostawać w obrębie
tego samego repozytorium i nie może być ignorowanym źródłowym zasobem
wejściowym. Te same zasady obejmują dowiązania wykorzystywane przez dostarczane
pliki konfiguracyjne. Do odrzucenia dopuszczenia prowadzą: dowiązania
nieśledzone, dowiązania wykraczające poza granice repozytorium, ignorowane
cele, kod importowany spoza tego repozytorium oraz źródła wewnątrz submodułu Git bez
własnego zweryfikowanego powiązania.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie zawęża on
po cichu zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe,
takie jak lokalne dla maszyny sekrety odczytywane jawnie przez konfigurację,
pozostają danymi uruchomieniowymi, których bajty nie są weryfikowane względem
commita wydania. Wyjątek ten nie sprawia jednak, że ignorowany importowany kod
ani ignorowany cel użytego dowiązania symbolicznego stają się dopuszczalne.
Potwierdzenie źródła nie poświadcza każdego zewnętrznego pliku ani usługi,
które zaufany kod konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz kompletnego grafu zależności
   produkcyjnych. Aplikacje typu bootstrap muszą rozwiązywać własny zgodny
   adapter Titan i Omnitron. Domyślnym spakowanym plikiem bootstrap jest
   `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wybrać inny
   skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i przygotowuje je (staging) w prywatnym
   katalogu. Może być uruchamiane, gdy stos obsługuje ruch. Udane przygotowanie
   może zwrócić `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki
   są gotowe, lecz aktywne aplikacje wciąż korzystają z poprzedniego kodu.
   W przypadku lokalnego stosu z niezależnym właścicielem wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje
   deklaracji z tego konkretnego kandydata, zanim będzie mógł przejrzeć plan
   zachowania zasobów. Administrator uruchamia polecenie
   `omnitron topology refresh <project> <stack> --release <release>`, gdy
   bieżące wdrożenie wciąż działa. Sprawdź ewentualne błędy przechwytywania dla
   poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania.
   Rozmieszczenie wymagające zatrzymania nadal będzie zgłaszać ten stan.
3. Zapisz bieżący wybór wydania z polecenia
   `omnitron --json stack status <project> <stack>` i uzgodnij okno serwisowe
   dla aplikacji. Aby utrzymać bazy danych i pozostałe kontenery stosu w stanie
   działania, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`,
   a następnie wykonaj ten sam tryb z opcją `--review <digest>`. Zatrzyma to
   aplikacje, wyłączy automatyczne wznawianie oraz zachowa własność
   infrastruktury i wybrane wydanie. Przed przejściem dalej zweryfikuj każde
   potwierdzenie zatrzymania. Pomiń `--keep-infrastructure` tylko wtedy, gdy
   przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie wydanie
   lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz specyficzne dla źródła sprawdzenia stanu
   zdrowia. Zwykłe kolejne uruchomienie, w tym po odzyskiwaniu kontrolera,
   wybierze ten sam manifest. Przeładowania projektu zachowują fizyczny punkt
   wejścia wydania.

Kontroler zapisuje wybrany identyfikator (ID) oraz skrót SHA-256 manifestu
w bazie SQLite. Właściciel utrzymuje aplikacje w stanie izolacji (fencing)
podczas zmiany ich definicji. Jeśli właściciel utraci potwierdzenie
(acknowledgement) podczas przełączania, sprawdź stan stosu przed wydaniem
jawnego polecenia uruchomienia kończącego operację. Zmieniona lub brakująca
zawartość wydania blokuje uruchomienie.

Przed testowaniem odzyskiwania po awarii kontrolera sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed
wystawieniem kolejnego certyfikatu pozostawia rezydującego właściciela
obsługującego swoje aplikacje oraz nadzorcę oczekującego na uzgodnienie stanu
(reconciliation). Zobacz [Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę (rollback), potwierdź, że objęte nią aplikacje zostały
zatrzymane, i uruchom to samo polecenie uruchamiania z identyfikatorem
poprzedniego wydania. Jeśli pierwotnym źródłem było drzewo robocze, użyj
polecenia `omnitron stack start <project> <stack> --working-tree`. Wybór ten
wpływa na późniejsze restarty. Migracje baz danych, zapisy zewnętrzne oraz
zdarzenia, które dotarły podczas przestoju, wymagają własnego planu zgodności
i odzyskiwania. Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga podłączonego niezależnego właściciela wykonania na
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego
podczas budowania. Alokacja należąca do innego kontrolera pobiera swoje wydanie
z tamtego kontrolera. Lokalna bramka (gateway) obsługująca zmienny katalog
statyczny z drzewa roboczego nie może używać tego wyboru wydania. Aplikacja
polegająca na skrypcie lub dowiązaniu symbolicznym poza archiwum musi spakować
tę zależność, zanim będzie mogła zostać przypięta.

### Zmiana aplikacji w lokalnym stosie {#changing-a-local-stacks-applications}

Gdy do lokalnego stosu dodawane są aplikacje lub z niego usuwane, użyj tego samego
procesu przygotowania wydania, zweryfikowanego zatrzymania i jawnego uruchomienia.
Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela wraz
ze swoją zarejestrowaną konfiguracją. Właściciel musi ogłaszać możliwość
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz etap
dopuszczania wydania w Console pokazują, które zachowane rejestracje zostaną
wycofane. Starszy właściciel zgłasza wymagane uaktualnienie przed zmianą
wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i nowe wydanie, w tym kompletne archiwa
   producentów dla wszystkich importowanych aplikacji. Sam skrót skryptu
   współdzielonego workera nie przypina importowanego przez niego SDK.
2. Przeanalizuj i przeprowadź zatrzymanie **całego starego stosu**. Jego
   zachowana inwentaryzacja obejmuje również aplikacje usunięte już z
   konfiguracji docelowej. Użyj flagi `--keep-infrastructure`, gdy bazy danych
   i pozostałe kontenery muszą pozostać uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, zamyka nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza
   standardowe uruchamianie w kolejności wynikającej z zależności. Logi,
   artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie i stan zdrowia każdej aplikacji. Po
   przerwaniu pracy kontrolera sprawdź faktyczny stan właściciela i jawnie ponów
   wybrane uruchomienie. Zimne odtwarzanie odczytuje ten sam wybór zapisany w
   SQLite. Start systemu i automatyczne wznawianie nigdy samodzielnie nie
   usuwają zachowanych aplikacji.

Aby wycofać zmianę, zatrzymaj bieżący stos, przywróć poprzednią konfigurację i
jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane rejestracje są
tworzone na nowo z tamtych oryginalnych, zapieczętowanych artefaktów.
Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja
lub nieudany trwały zapis blokują przejście; nie są traktowane jako udane
usunięcie.

W przypadku odwracalnych rozszerzeń o pojedynczą aplikację po stronie odbiorcy
ogłaszającego `stoppedStackReconciliation` polecenia
`omnitron stack check-release` oraz `omnitron stack start` akceptują flagi
`--infrastructure preserve --add-application <name>` (dla jednej niezależnej
aplikacji bez zależności startowych i migracji) oraz
`--return-expansion <digest>` (wraz z `--deployment-review`), aby czysto
powrócić do poprzedniego stanu.

Osobny stos deweloperski może wtedy zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producentów. Podział
istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania
wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego,
publicznego zatrzymywania ani wyboru źródła dla pojedynczej aplikacji i nie
czyni przełączenia całego stosu bezpiecznym bez uprzedniego sprawdzenia
współdzielonych usług, których ono dotyczy.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać albo swoją zarejestrowaną kopię roboczą, albo
wybrane wydanie. Lokalny host, katalog roboczy projektu podany jako `cwd` oraz
`watch: true` nie oznaczają, że działający kod pochodzi z tej kopii roboczej.
Sprawdź zaobserwowaną tożsamość wydania i punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR; edycja
kopii roboczej nie może zaktualizować takiego serwera.

Bieżący trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. Polecenie
`project reread` zachowuje wybrane wydanie. Obecnie nie istnieje trwały
przełącznik na poziomie pojedynczej aplikacji między kodem z kopii roboczej a
kodem wydania. Nie podmieniaj zainstalowanego ładunku ani nie redefiniuj
prywatnie wpisu właściciela, aby zasymulować takie działanie: omija to
mechanizm wyboru i może zostać utracone podczas odzyskiwania.

Niezawodne przejście dla pojedynczej aplikacji wymaga tego samego utrwalonego
wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki, a także
operacji przejścia po stronie właściciela ograniczonej wyłącznie do wybranych
aplikacji. Musi ono zachowywać tożsamości pozostałych procesów, przetrwać
przerwanie pracy kontrolera oraz przechowywać poprzednie źródło na potrzeby
wycofania zmian. Dopóki ten kontrakt nie zostanie wdrożony i zakwalifikowany,
stosu zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno
przełączać w tryb deweloperski jako poprawki frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Odbiorca może przypiąć jedną aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Uzyskaj jego identyfikator oraz dokładną wartość `manifestSha256` za pomocą
polecenia `omnitron --json release show <release-id>`; Console wyświetla ten
sam skrót w sekcji **Wydania → Zbudowano z → SHA-256 manifestu**. Zapisz obie
wartości w konfiguracji odbiorcy:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Zbuduj odbiorcę za pomocą standardowego polecenia `omnitron release build`.
Sprawdza ono bramki producenta, rozmiar i skrót archiwum, zamrożony punkt
wejścia, źródło pakietu oraz cel wykonania. Stare archiwum bez tych zapisów nie
może zostać zaimportowane. Alias po stronie odbiorcy zmienia nazwę aplikacji w
jego stosie; nie przebudowuje archiwum ani nie zastępuje SDK producenta.
Odbiorca przenosi dokładne bajty manifestu producenta oraz jego archiwum, dzięki
czemu pozostaje samowystarczalny nawet wtedy, gdy samodzielne wydanie producenta
zostanie później usunięte z magazynu. Zagnieżdżone importy zachowują każde
odniesienie do producenta oraz wyniki jego niezależnych bramek.

W sekcji **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, cel wykonania oraz łańcuch
manifestów. Tekst i JSON z CLI pokazują to samo pochodzenie dla każdej
aplikacji. Pola źródłowe najwyższego poziomu po stronie odbiorcy nadal opisują
jego własną kompilację. Są to zapisane dane wejściowe kompilacji; bieżące
obserwacje uruchomieniowe pozostają w sekcji **Stan wdrożenia**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie odbiorcy zgodnie z powyższym
opisem. Plik wykonywalny Node producenta, ABI oraz platforma muszą pasować do
lokalnego właściciela wykonania, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym aplikacji jest
zainstalowany pakiet. Jawne ustawienie `cwd` może wskazywać zewnętrzne
mutowalne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani
zależności z roboczej kopii deweloperskiej. Wpis `releaseFrom` nie może
jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`,
`releaseRoot` ani włączać obserwatora zmian.

Przygotowanie weryfikuje kod bez uruchamiania procedury bootstrap producenta.
Szczegóły dotyczące wymagań wstępnych i topologii pozostają nieznane, dopóki
jego deklaracja nie stanie się dostępna w ramach normalnego cyklu życia
aplikacji; nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania
wybranego wydania sprawdzenia migracji porównują faktyczny pakiet producenta i
jego istniejące pliki migracji. Brak informacji o wcześniejszym pochodzeniu lub
zmienione zastosowane migracje blokują aktualizację.

Zdalne wdrażanie importowanej aplikacji jest odrzucane przed wprowadzeniem
zmian w aprowizacji lub rejestracji. Wymaga ono deklaracji wdrożeniowych
przechwyconych po stronie producenta oraz kompatybilnego zdalnego właściciela;
lokalny import nie nadaje takich uprawnień. Starsi lokalni właściciele mogą
uruchamiać zweryfikowany pakiet, nie zwracając potwierdzenia uruchomienia.
Wybrane wydanie i sprawdzone pliki nadal stanowią użyteczny dowód, ale żadne z
nich nie jest przedstawiane jako potwierdzona tożsamość bieżącego procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama sieciowa
potrzebuje plików dostarczonych w artefakcie aplikacji. Na przykład brama może
udostępniać katalog `dist/public` przypiętej aplikacji o nazwie `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama udostępnia
jej pliki, a stos nie powinien uruchamiać procesu aplikacji webowej. Narzędzie
do budowania wydań dołącza wskazany artefakt, sprawdza deklarację montowania
oraz rejestruje wszelkie zadeklarowane programy migracji. Zbudowanie pierwszego
wydania odbiorcy nie wymaga uruchomionego stosu ani istniejącej instalacji
odbiorcy.

Przed uruchomieniem stosu przygotuj i wybierz wydanie odbiorcy. Omnitron
weryfikuje zainstalowany ładunek i montuje jego katalog w trybie tylko do
odczytu pod ścieżką `target`. Diagnostyka stosu w CLI i Console wymienia
aplikację, usługę oraz ścieżkę docelową nadal oczekujące na wybór. Topologia
może pokazywać zadeklarowaną usługę, zanim jej artefakt zostanie zainstalowany.

### Odczyt pochodzenia wykonywanej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może korzystać z publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe z
bajtami dopuszczonymi do jej uruchomienia. Standardowa procedura bootstrap
Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan
przed inicjalizacją providerów typu eager. Nie dodaje to zależności od Omnitron
w samym Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje zgadzają się z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i odbiorcy wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie mają kompatybilnego kontraktu pochodzenia. | Zgłaszaj nieznane pochodzenie albo odrzuć operację, która go wymaga. |

Nieprawidłowo sformułowane metadane, zmieniony ładunek lub niedopasowane
środowisko uruchomieniowe powodują zgłoszenie wyjątku
`RuntimeOriginVerificationError`. Te błędy nigdy nie stają się niedostępnym
kontekstem. Zweryfikowane procesy potomne bootstrapu muszą ładować
skompilowane moduły z tej samej sprawdzonej instalacji. Praca na kopii roboczej
zachowuje swoją zwykłą ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`),
`consumer`, `entry`, `payloadSha256`, `executableSha256` oraz `observedAt`.
Importowane artefakty zachowują oryginalne wydanie, manifest, archiwum, commit
projektu i commit SDK producenta. Odbiorca zapisuje wybrane wydanie oraz alias
aplikacji oddzielnie. Lokalne przygotowanie i zdalne generowanie potwierdzeń
używają tego samego mapowania pochodzenia. Gdy kompatybilny właściciel
zweryfikuje powiązanie odbiorcy, CLI i Console grupują jego aplikacje pod tym
wybranym wydaniem i zachowują każdego oryginalnego producenta w rozwiniętych
szczegółach dowodowych. Różni producenci w obrębie jednego wydania odbiorcy
nie są zatem błędnie traktowani jako sprzeczne wdrożenia. Brakujące lub
nieprawidłowo sformułowane dane odbiorcy nigdy nie stają się potwierdzonym
wyborem; starsze potwierdzenia uruchomienia zachowują swoje pierwotne
znaczenie.
Zdalne importy nadal podlegają ograniczeniom wdrożeniowym opisanym powyżej.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku podczas
uruchamiania nie jest potwierdzeniem uruchomienia od właściciela procesu ani
ciągłą weryfikacją działającej pamięci. Starszy właściciel może uruchomić
aplikację, podczas gdy jej tożsamość uruchomieniowa pozostaje niezgłoszona.
SDK aplikacji nie może dodać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego, skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD
kopii roboczej źródeł i wersja pakietu nie są jego zamiennikami. Obiekty DTO w
przeglądarce mogą używać `ArtifactIdentity`, `assertArtifactIdentity` oraz
`parseArtifactIdentity` z `@omnitron-dev/omnitron/runtime/identity` bez
importowania interfejsów API systemu plików czy procesów. Parsowanie waliduje
sześć pól tożsamości; nie dopuszcza artefaktu ani nie dowodzi, że wywołujący
dostarczył prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych z tym
kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej
sesji w dalszym przetwarzaniu. Nie nadawaj historycznym wierszom ani
komunikatom innego producenta etykiety bieżącego środowiska uruchomieniowego
agregatora. Brakujące historyczne dowody pozostawiaj jawnie oznaczone.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj niezależnego od interfejsu punktu wejścia
`@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany
manifest lub natywne artefakty. Wypełnij świeży katalog przejściowy
zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem swojego
manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca linki symboliczne. Program zapisujący
archiwum obsługuje również wewnętrzne linki względne dla grafów zależności,
sortuje wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu systemu
plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy
budowania zakończą się w tym samym czasie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu decyduje o tym, w jaki sposób kontroler pozyskuje framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru roboczego. Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza oryginalne archiwa względem skrótów SHA-512 z pliku lockfile, weryfikuje ich wspólny commit źródłowy i sprawdza zainstalowane pliki pakietów. Sąsiednia kopia robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełne pole `gitHead`; starsze pakiety bez tego potwierdzenia nie mogą ustalić swojego commitu frameworka. Poświadczenia rejestru należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypiąć lokalne archiwa tar frameworka w repozytorium Git. Podaj dokładny commit źródłowy za pomocą `--omni-commit <sha>`. Narzędzie budujące wydania niezależnie buduje ten commit z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich skróty SHA-512 z pliku lockfile oraz weryfikuje zainstalowane pliki pakietów. Żaden dostawca hostingu ani nazwa gałęzi nie są wymagane. Manifest zapisany przez projekt korzystający z frameworka nie może samodzielnie potwierdzić pochodzenia pakietu.
- **Linkowana kopia robocza.** Na potrzeby rozwijania frameworka skieruj linki obszaru roboczego na pojedynczą kopię roboczą Omnitron. Kontroler buduje linkowane pakiety z jej czystego klonu. Mieszanie linkowanych pakietów frameworka z pakietami z rejestru kończy budowanie błędem.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie zostało zakończone; nie oznacza to, że wydanie przeszło swoje kontrole. CLI i Console interpretują te same zapisane wyniki bramek i artefaktów. Polecenie `release build` kończy się kodem **0** tylko wtedy, gdy każda zapisana kontrola zakończyła się powodzeniem i żaden artefakt nie zakończył się błędem, kodem **1** w przypadku błędu kontroli lub artefaktu oraz kodem **2**, gdy brakuje kontroli lub nie zostały one ukończone (w tym z powodu `--skip-gates`, przekroczenia limitu czasu lub wymuszonego zakończenia kontroli). Błąd ma pierwszeństwo przed nieukończonymi kontrolami. Sygnały oraz wcześniejsze wyjątki budowania zachowują swoje standardowe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone błędem, wyświetla konkretną przyczynę związaną z bramką lub artefaktem i zachowuje identyfikator wydania, manifest, logi oraz poszczególne wyniki na potrzeby diagnostyki. Pozytywne wyniki kontroli budowania nie autoryzują wdrożenia: kontrola dopuszczenia miejsca docelowego, źródła, środowiska uruchomieniowego, roli oraz cyklu życia nadal uruchamia się podczas wybierania wydania.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Do przeglądania historii źródeł Omnitron używa Gita zamiast API dostawcy hostingu. GitHub, GitLab, prywatne serwery, kopie lustrzane oraz lokalne repozytoria korzystają z tego samego kontraktu. Repozytorium oficjalnego pakietu jest wartością domyślną dostarczaną przez jego metadane, a nie wymaganiem platformy.

Domyślne ustawienia projektu przechowuj obok istniejących bramek wydania w pliku `package.json` obszaru roboczego:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

Pole `repository` wskazuje rzeczywiste źródło SDK. Pole `ref` jest opcjonalne: pełna referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi; pełna referencja `refs/tags/...` wymaga, aby odpowiadał on temu tagowi. Pominięcie tego pola nie oznacza domyślnie gałęzi `main`. Konfiguracja jest odczytywana z wybranego commitu projektu. Wybór odbywa się zawsze w jednej kolejności: nadpisanie dla danego budowania, zatwierdzone pole `omnitron.framework`, a następnie metadane repozytorium przypiętego w pliku lockfile pakietu frameworka. Starsze pakiety bez metadanych repozytorium korzystają z repozytorium zadeklarowanego przez pakiet narzędzia budującego. Praca w trybie linkowanym korzysta ze swojej linkowanej kopii roboczej, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna konfiguracja powoduje błąd zamiast cichego wyboru innego źródła.

Świadome nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Za pośrednictwem Console lub RPC wybór innego repozytorium SDK albo przekazanie dowolnego niepustego nadpisania zmiennych środowiskowych wymaga aktualnej sesji administratora oraz trwałego zapisu intencji w dzienniku audytu przed rozpoczęciem budowania. Skrypty źródłowe oraz ustawienia środowiska dla Gita, menedżerów pakietów lub interpreterów mogą uruchamiać kod jako użytkownik systemu operacyjnego kontrolera. Audyt zapisuje wyłącznie nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt zmiennych środowiskowych nie stanowi nadpisania. Operatorzy nadal mogą budować zarejestrowane projekty, korzystając z zatwierdzonych ustawień źródła oraz bieżącego środowiska kontrolera. Lokalne CLI działa z uprawnieniami użytkownika systemu operacyjnego, który je wywołuje; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą czystej funkcji `parseFrameworkSource` z modułu `@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne referencje oraz poświadczenia; nie pobiera kodu ani nie przyznaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło SDK**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console raportują wybrane repozytorium, referencję i dokładny commit w postępie budowania. Nadpisania są zapisywane razem z żądaniem budowania, a wynikowy manifest zachowuje rozwiązane repozytorium, dokładny commit oraz każdą wymaganą referencję. Console wyłącza nadpisania bez aktualnego dostępu administratora lub wtedy, gdy starszy kontroler nie zgłasza ich obsługi; takie kontrolery zachowują swoje wcześniejsze zachowanie wyboru źródła. Poświadczenia muszą pozostawać w agencie SSH lub helperze poświadczeń Gita; adresy URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta HTTP narzędzia pnpm. Czysta kopia wybranego obszaru roboczego dostarcza pliki `pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza poświadczenia, w tym przeznaczone wyłącznie dla użytkownika polecenia `tokenHelper`. Rejestry zakresów, opcje TLS oraz proxy podlegają tej samej kolejności pierwszeństwa co instalacja z zamrożonym plikiem lockfile. Weryfikacja pobierania nigdy nie uruchamia hooków cyklu życia pakietu ani hooków `.pnpmfile`. Oryginalne skompresowane bajty muszą być zgodne z zatwierdzonym skrótem SHA-512, zanim ich zawartość będzie mogła potwierdzić tożsamość pakietu.

Uruchamiaj kontroler w standardowym środowisku bez przekierowań repozytorium lub obiektów Gita, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł odrzuca te nadpisania, ponieważ mogą one zmienić, które repozytorium jest sprawdzane. Wykonawca wydań dziedziczy klucze ze środowiska otaczającego. Wewnętrzne żądanie do rejestru wymagające usunięcia klucza jest odrzucane przed uruchomieniem workera; częściowe środowisko nie jest traktowane jako odizolowane środowisko procesu. Helpery poświadczeń Gita i konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit; do sklonowania tych lokalnych danych wejściowych nie jest wymagana dostępność usługi hostingu projektu. Wskaż lokalne repozytorium SDK jawnie, gdy jego commit jest dostępny tylko na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Narzędzie budujące nadal tworzy czyste klony, wykonuje instalację z zamrożonym plikiem lockfile oraz zadeklarowane bramki, a także weryfikuje zawartość archiwów. Wymagane są przygotowane zależności lub dostępny rejestr; wybór lokalnego Gita nie sprawi, że brakujące pakiety staną się dostępne. Aby przeprowadzić budowanie w pełni offline, przygotuj wcześniej te zależności oraz wszelkie dane testowe dla bramek.

Publikacja źródła to osobna obserwacja wykonywana w czasie budowania. Lokalne repozytorium może stanowić prawidłowe dane wejściowe dla budowania bez zdalnej publikacji. Awaria sieci lub niedostępność historii przodków oznacza stan **niezweryfikowany**, a nie dowód na to, że commit nie został opublikowany. Same zapisane w pamięci podręcznej gałęzie śledzące zdalne repozytorium nie potwierdzają publikacji. O tym, czy potwierdzona zdalna publikacja jest wymagana do wdrożenia, decyduje polityka stosu `release.requireOnRemote`. Gdy zostanie pominięta lub ma wartość `false`, publikacja nie jest warunkiem wstępnym; wydanie nadal musi spełniać wszystkie pozostałe wymagania. Jawna wartość `true` pozostaje egzekwowana, również w przypadku importowanych producentów. Nadpisania źródła nie pomijają bramek, weryfikacji sum kontrolnych ani tej polityki. Stany te nigdy nie wskazują, gdzie działa aplikacja. Praca w trybie offline wymaga również, aby wybrane źródła, zależności oraz zadeklarowane bramki były dostępne w danym środowisku.

W Console widok **Wydania → Zbudowano przy użyciu** oraz polecenie CLI `omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj flagi `--json` w CLI, aby sprawdzić zapisane wersje npm i skróty integralności. Na zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania oraz zgodnego środowiska docelowego Node. Jego SDK aplikacji pozostaje dokładnie tym spakowanym grafem zależności, który wskazał producent; nie musi ono współdzielić commitu SDK właściciela wykonania. Sama aktualizacja backendu może pozostawić starszego właściciela odpowiedzialnego za aplikacje.

Dopuszczenie wydania pobiera natywne dowody za pośrednictwem tych samych zarejestrowanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu końcowego Netron co instalacja. Nie wnioskuje ono o zgodności na podstawie publicznej wersji demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna zdalna sonda zarządzanego właściciela obsługuje instalacje Linux z systemd; instalacja lokalna weryfikuje swojego rezydującego właściciela oraz natywny plik wykonywalny na hoście lokalnym. Zmiana właściciela lub uprawnień przyznanych kontrolerowi unieważnia dowód. Niedostępny właściciel, niekompletne środowisko docelowe lub sprzężony demon powodują odmowę jeszcze przed jakąkolwiek migracją lub restartem aplikacji. Usuń wskazaną przyczynę i powtórz kontrolę wydania; zmiana znacznika budowania nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla linkowanych źródeł opcja `--omni-commit` wybiera rewizję. Dla pakietów z rejestru sprawdza ona dokładny commit już przypięty w ich archiwach.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Opcja `--for <stack>` dołącza statyczny pakiet (bundle) dla środowiska bramy tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez uruchomione i zatrzymane bramy, w tym starsze bramy, które montują budowanie bezpośrednio. Brakujący link `current-<project>-<stack>` nie wskazuje innego budowania: oryginalne montowanie pozostaje chronione przed czyszczeniem wynikającym z polityki retencji. Istniejące karty przeglądarki zachowują dostęp do swoich zasobów z hashem zawartości po opublikowaniu nowszego budowania.

Opcja `--keep-source` zachowuje klony budowania po zakończeniu z sukcesem. Opcja `--skip-gates` oznacza bramki jako nieuruchomione; nie tworzy zweryfikowanego wydania odpowiedniego dla stosu, który wymaga tych bramek.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydania, zadeklaruj nazwy ich skryptów w pliku `package.json` obszaru roboczego. Przykładowo ustaw `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`, gdy oba skrypty istnieją. Każdy z nich jest uruchamiany po kolei przez `pnpm run` z limitem czasu dla pojedynczej bramki (`1..1440` pełnych minut; bramki niewymienione na liście mają domyślnie `120` minut, a każdy obiekt `GateOutcome` zapisuje pole `timeoutMs`). Nieznane nazwy bramek lub limity czasu spoza zakresu kończą błędem zarówno podgląd, jak i budowanie, a narzędzie budujące ponownie weryfikuje przypiętą w Git politykę bramek oraz treść skryptów przed każdą bramką. Błędny lub przerwany skrypt pozostawia każdą kolejną bramkę oznaczoną jako `not-run`. W każdym obszarze roboczym stosuj jedną definicję bramek. Projekt, który dostarcza jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz plik `scripts/gates.mjs`, nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek oraz listą artefaktów. Manifest opisuje, co zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął stos.

## Zrozumienie, co zostało zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt jest właścicielem wielu stosów. Wydanie to zapisana kompilacja, którą można wdrożyć na kilku stosach; jej zbudowanie ani pobranie nie uruchamia żadnej aplikacji. Należy rozdzielać następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zarejestrowane wdrożenie | Najnowszy rekord audytu `stack.start` dla danego stosu |
| Poświadczenie | Co zmierzyły sondy, na jakim stosie i o jakiej porze |
| Migawka publikacji Git | Zarejestrowany wynik publikacji kodu źródłowego w czasie kompilacji; nowe kompilacje odpytują zadeklarowane zdalne repozytorium origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** wyświetla listę jego stosów, rozmieszczenie, liczbę działających i skonfigurowanych aplikacji oraz ostatnie zarejestrowane wdrożenie. Ten sam widok pojawia się w szczegółach wydania oraz stosu. Linki do stosu i wydania łączą te widoki. Lista artefaktów zlicza przestrzeń zajmowaną na kontrolerze w ramach wybranego filtra projektu. Nie jest to liczba aktywnych wdrożeń. Oznaczenie **Wysokie obciążenie hosta** rejestruje sytuację, w której pięciominutowa średnia obciążenia hosta kompilacji przekroczyła liczbę rdzeni CPU po zakończeniu sprawdzeń; wyniki bramek pozostają odrębne.

Na przykład `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa wyłącznie stos zdalny. Historyczne wydanie widoczne obok `test` nie dowodzi, że procesy nadal korzystają z tej kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele raportują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, pierwotny skrót SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji są przekazywane wraz z każdą obserwacją procesu. Console wyświetla status **Zweryfikowano wydanie uruchomienia** tylko wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące instancje równorzędne, starsi właściciele, sprzeczne manifesty i mieszane wydania pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt dopuszczony przy uruchomieniu; nie kontroluje ono w sposób ciągły kodu już załadowanego do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego rekordu audytu, nazwy katalogu ani znacznika pamięci podręcznej kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają nieznane, a nie zatrzymane ani puste. Potwierdzenia uruchomienia ufają węzłowi, jego właścicielowi procesu oraz lokalnemu systemowi plików; nie są to podpisane zdalne poświadczenia chroniące przed przejętym hostem ani przed innym procesem o tych samych uprawnieniach użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie od pola `launchId` w potwierdzeniu. Wspólny czytnik wymaga ich zgodności, gdy właściciel dostarcza generację. Obejmuje to wątki robocze, pule procesów oraz aplikacje składające się wyłącznie z procesów roboczych, które nie mają pojedynczego głównego identyfikatora PID; `pid: null` nie oznacza, że taka aplikacja została zatrzymana. Podmiana procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczna podmiana powtarza pierwotną weryfikację pliku wykonywalnego oraz środowiska programu ładującego przed utworzeniem procesu. Po ustabilizowaniu się składu właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładne, działające procesy potomne nadzorcy oraz procesy robocze puli obserwowane przez cały czas trwania tego sprawdzenia. Zmieniony plik, nieudane dopuszczenie, brakujący proces roboczy lub jednoczesne zatrzymanie powoduje jawne oznaczenie przyczyny jako **niezgłoszone**. Zwykła wymiana procesów roboczych może zatem odzyskać zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo ukończone przeskalowanie może potwierdzić faktycznych członków; gotowość oraz żądana liczba procesów roboczych pozostają odrębnymi obserwacjami.

Nieaktualnej lub niepoprawnie sformułowanej generacji nie może uratować dodatni identyfikator PID. Starsi właściciele bez generacji zachowują odczyt oparty na identyfikatorze PID; aplikacje bez głównego identyfikatora PID pozostają oznaczone jako **niezgłoszone**, dopóki zaktualizowany właściciel nie będzie mógł zaobserwować ich uruchomienia. Sama aktualizacja backendu nie może wytworzyć tego brakującego dowodu. W stosach rozproszonych każda fizyczna replika ma własną generację i potwierdzenie; wiersz zagregowany nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie rozstrzygnąć raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Format JSON rozdziela `inventory`, `history` oraz pole `runningRelease` dla każdego stosu. Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zgodności oraz określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj opcji **Sprawdź zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu, dostępna dla użytkowników z rolą przeglądającego; nigdy nie uruchamia się podczas odpytywania o status i nigdy nie restartuje aplikacji. Węzeł opiera swój odczyt na świeżych obserwacjach procesu, czasu uruchomienia oraz punktu wejścia pochodzących od właściciela, a następnie oblicza skróty zachowanych archiwów i bieżącego pliku rozruchowego. Kontroler dopasowuje skrót SHA-256 archiwum **oraz liczbę bajtów** do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji. Zmieniony plik rozruchowy lub inna raportowana kompilacja frameworka mają status **zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy kandydaci pozostają widoczni jako niejednoznaczni. W przypadku zamrożonych instalacji obiekt `InstalledArtifactObservation` może także zawierać maksymalnie dwie wartości `retentionPins` (`{ releaseId, manifestSha256 }` z prywatnego potwierdzenia v2, czyszczone przy `changed-during-inspection`) wyłącznie jako pozytywne wskazówki dotyczące retencji — nigdy jako dowód załadowanego kodu i nigdy jako pozwolenie na usuwanie nieprzypiętych wydań. Zgodny plik rozruchowy to jedynie częściowe sprawdzenie instalacji; inne pliki oraz załadowana pamięć nie zostały potwierdzone. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany w trakcie inspekcji pozostają jawne, zamiast stawać się fałszywym dopasowaniem. Format JSON dodaje osobną kolekcję `installed` bez zmiany `runningRelease`; modyfikacje, niejednoznaczność lub niekompletna inspekcja również zwracają kod wyjścia `2`.

Inspekcja jest ograniczona: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe węzła mają limit 45 sekund. Stos sprawdza maksymalnie 16 węzłów przy czterech równoczesnych żądaniach i raportuje wszelkie węzły wykluczone z powodu budżetu czasu. Większe instalacje lub brakujące źródła wymagają osobnego sprawdzenia integralności. Od użytkownika przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zarejestrowane wdrożenie. **Git: zarejestrowano publikację** oznacza, że manifest zapisał pozytywny wynik publikacji źródeł. **Git: nieopublikowane źródło** oznacza zapisanie wyniku negatywnego, w tym źródła jawnie lokalnego. **Git: niezweryfikowane** oznacza, że środowisko budujące nie było w stanie potwierdzić publikacji. Etykiety te opisują dowody dotyczące kodu źródłowego, a nie wykonywanie na localhost, stan przesyłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego zdalnego repozytorium origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczą do potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację gałęzi śledzących zdalne repozytorium wykonaną przez ich środowisko budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację, przebuduj projekt. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zarejestrowany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani możliwości wycofania.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanonicznym projektem i stosem oraz wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe znaczniki czasu pozostają jawną niepewnością; nie jest wymagana żadna dodatkowa rejestracja projektu.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz `readSourcePublication` na potrzeby innych klientów. Łączy on istniejące interfejsy API stosów i audytu bez aprowizacji, uruchamiania, zatrzymywania ani wdrażania czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są rozwiązywane względem obszaru roboczego konsumenta w profilu deweloperskim, włącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry` dla opublikowanych pakietów albo `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalny pakiet zbiorczy zawiera pakiety z obszaru roboczego oraz lokalne nadpisania archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, sprawdza poprawność nazwy pakietu każdego archiwum i zapisuje jego wersję oraz skrót SHA-256 w pliku `BUNDLE.json`. Środowisko docelowe instaluje te same bajty. Brakujące archiwum lub archiwum umieszczone poza źródłowym obszarem roboczym kończy kompilację błędem, zamiast po cichu wybierać opublikowany pakiet. Kopia jest ponownie weryfikowana przed ukończeniem pakietu zbiorczego; zmiana archiwum w trakcie pakowania kończy kompilację błędem. Zawartość archiwów, konfiguracja rozwiązywania zależności oraz pliki blokad również uczestniczą w pamięci podręcznej kompilacji aplikacji, w tym przy podmianach tej samej wersji.

Zależności bezpośrednie i opcjonalne używają tego samego nadpisania co konsumenci przechodni. Nadpisania wersji z rejestru również są zachowywane. Pliki binarne specyficzne dla platformy są instalowane na hoście docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik blokady, usuń lokalne nadpisanie archiwum i zweryfikuj czystą instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowane przesłanie, tag dystrybucyjny oraz archiwum tarball gotowe do pobrania mogą stać się widoczne w różnych momentach. Pobierz pakiet według nazwy i dokładnej wersji z czystej pamięci podręcznej, aby przejść przez ten sam indeks co podczas instalacji. Jeśli ten odczyt zwróci `ETARGET` po tym, jak npm zaakceptował przesłanie, zachowaj pierwotne potwierdzenie i ponów odczyt po zaktualizowaniu indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z wartością integralności z rejestru, jak i z potwierdzeniem przygotowania (Omnitron 0.4.48 przypina Xec `0.13.11` i Kysera `0.10.8`). Gdy cała partia będzie zgodna, zaktualizuj wspólnie manifesty i plik blokady. Każdy wyjątek dotyczący minimalnego wieku wydania ogranicz do dokładnej, zweryfikowanej wersji pakietu. Wykonaj dwie kompilacje z oddzielnych, czystych kopii repozytorium przy użyciu tego samego pliku wykonywalnego Node, wersji pnpm oraz celu kompilacji. Porównaj środowisko uruchomieniowe, archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego. Aktywne rejestracje wydań nadal wskazują na swoje pierwotne skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w obszarze roboczym projektu lub uruchom `omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania w obrębie jego węzłów. Rozwiń **Szczegóły transferu**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host oraz nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler może dostarczać raporty bez tożsamości obszaru roboczego. Console umieszcza je za jawnym elementem sterującym. Użyj sekcji **Audyt** dla zarejestrowanych uruchomień oraz **Wydania**, aby uzyskać dowody potwierdzające, jaki artefakt załadował proces.

## Walidacja powiązanych kopii roboczych źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić równoległą kopię roboczą Omnitron.
Kreator wydań odtwarza ten względny układ za pomocą czystych klonów
przypiętych commitów. Narzędzia aplikacji mogą używać tej samej walidacji
przez punkt wejścia `@omnitron-dev/omnitron/source-layout` dostępny wyłącznie
w środowisku Node:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów źródłowych, cele nienależące do
przestrzeni roboczej oraz układy wykraczające poza izolowany katalog
budowania. Narzędzia muszą również sprawdzać, czy zainstalowane linki
i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu
z równoległą kopią roboczą. Nie zastępuj tej walidacji limitem dozwolonej
liczby linków: dodanie modułu frameworka nie zmienia tego, czy układ jest
odtwarzalny.

Podczas weryfikacji pliku lockfile poprzednika z łatką w trakcie pierwszego
przejścia na rejestr pakietów z zakresem, moduł
`@omnitron-dev/omnitron/source-layout` eksportuje także funkcję
`previousPrismLayout(lockfile, selector, digest)` (wymagającą dokładnego
selektora `'@omnitron-dev/prism@<semver>'` oraz 64-znakowego skrótu
szesnastkowego SHA-256 zgodnego z polem `patchedDependencies` w pliku lockfile
oraz z wartością `patch_hash` każdej migawki Prism). Funkcje
`readReleaseGraph` i `readFrameworkLayout` nadal odrzucają wszystkie lokalne
łatki `@omnitron-dev/*` w wydaniach kandydujących.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów sond dla danego wydania na wskazanym
stosie. Samo powodzenie budowania nie potwierdza jeszcze, że wdrożona
aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Opcja `--on-node` przenosi własne sondy wydania na węzeł stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację
sond. Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać wcześniej zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza
aktualność atestacji względem historii wdrożeń. Zarejestrowane niepowodzenie
sondy pozostaje niepowodzeniem — zapisanie wyniku nie zmienia go w zaliczoną
bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj jego poświadczenie
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja pobrania sprawdza otrzymane wydanie przed udostępnieniem go lokalnie.
`--root <dir>` zmienia lokalny katalog główny wydań. `push --repair` przepisuje
obiekty, gdy magazyn zostanie uznany za uszkodzony; jest to jawna operacja
naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik (bucket) S3 może obsługiwać węzły budowania na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy węzły budowania mają do niego bezpośredni dostęp. W przypadku usługi MinIO przypisanej do interfejsu pętli zwrotnej (loopback) skonfiguruj węzeł budowania na hoście magazynu, wskazując lokalny punkt końcowy. Na pozostałych węzłach budowania dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania oraz Console korzystają z tej samej konfiguracji.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Konto usługowe SSH wymaga wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw sesje powłoki, przekierowanie agenta, terminale PTY oraz zdalne przekierowanie wyłączone. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisującego do obiektów jego projektu, a kontom odczytującym przyznaj wyłącznie dostęp potrzebny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Releases → Build a release**, aby sprawdzić skonfigurowane miejsce docelowe. Ta inspekcja odczytuje wyłącznie konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując skrót SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują osobne usługi, dopóki trasa nie zostanie skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wystaw niezależne poświadczenia zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj kontom zapisującym uprawnienia do warunkowych operacji PUT i GET na obiektach ich projektu. Tożsamość administracyjną pozostaw na hoście magazynu. Zweryfikuj dostęp przy użyciu syntetycznego wydania przed przypisaniem profilu roboczego. Odbiorca z prawem tylko do odczytu nie może mieć możliwości zapisu, węzeł budowania nie może zapisywać do prefiksu innego projektu, a anonimowe żądanie GET dla znanego indeksu musi zakończyć się niepowodzeniem. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać dyrektyw `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd uniksowych i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wystaw osobny klucz dla każdego węzła i upewnij się, że autoryzowane klucze publiczne są czytelne dla tego konta. Zweryfikuj efektywną politykę za pomocą `sshd -T -C` oraz przetestuj jedno dozwolone i jedno zabronione miejsce docelowe. Przechowuj poświadczenia SSH oraz poświadczenia S3 w odpowiednich skarbcach węzłów.

Sprawdź zarówno wsparcie bezpieczeństwa serwera S3, jak i jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisanymi stopkami (unsigned trailers) w warunkach opisanych w biuletynie dostawcy. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów do odzyskiwania {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez opcji `--yes` czyszczenie zgłasza jedynie, co zostałoby usunięte. Przez RPC
(`OmnitronRelease.prune`) oraz w Console w widoku **Releases → Prune**
usunięcie wymaga podania 64-znakowego szesnastkowego skrótu `review` zwróconego
przez podgląd (przestarzałe `apply: true` jest odrzucane) i obsługuje
ograniczanie zakresu do wybranego projektu. Rzeczywiste czyszczenie chroni
wydania wskazane w najnowszych rekordach wdrożeń oraz w aktywnych wyborach
stosu (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` oraz dowody workerów lub
konsumentów). Jeśli ta historia jest niedostępna albo zapisane wydanie nie ma
tożsamości, zwykłe czyszczenie odmawia działania. Ta ochrona nie atestuje
bieżącej tożsamości procesu — przed usunięciem jawnie zachowaj artefakty
odzyskiwania i zbadaj wdrożenia wykonane poza standardowym przepływem.

Zachowanie artefaktu to tylko jeden z elementów odzyskiwania. Poprzednia
aplikacja musi nadal być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

### Wycofywanie archiwów po potwierdzeniu {#post-confirmation-archive-retirement}

W domyślnym, prywatnym dla demona magazynie wydań kontrolera (pomijanym zawsze,
gdy ustawiona jest zmienna `OMNITRON_RELEASES_DIR`, gdy budowania są
uruchomione lub w kolejce, gdy audyt jest niedostępny albo gdy dowolny stos ma
nieukończone operacje, niekompletne dowody rozmieszczenia lub niepotwierdzone
wydania aplikacji), nowe potwierdzone wdrożenie lub przekazanie automatycznie
wycofuje nieużywane, przestarzałe archiwa aplikacji:

- **Zbiory chronione:** zachowuje 5 najnowszych kompletnych budowań na
  fizyczny projekt (tożsamość `project` + `omni`), aktywne wybory stosów,
  potwierdzenia uruchomienia, aktywne cele wdrożeń i wydania do wycofania,
  wydania workerów/konsumentów, zaimportowane łańcuchy producentów, kopie
  robocze z katalogiem `src/` oraz aktywne transfery `files:job:*`.
- **Zwalnianie wykorzystanego uprawnienia:** zwalnia wykorzystane uprawnienie
  publikacji w Files dopiero po przejściu nieprzerwanego łańcucha
  potwierdzonych wdrożeń wstecz o co najmniej dwa potwierdzone zastąpienia
  (`depth >= 2`, z zachowaniem możliwości wycofania) i zweryfikowaniu
  pojedynczego ukończonego zadania transferu względem i-węzła fizycznego
  katalogu wydania.
- **Atomowe odłączanie:** pod blokadą zapisu SQLite ponownie sprawdza
  własność, atomowo zmienia nazwę `<release>/artifacts` na
  `<release>/.retired-artifacts` i usuwa wyłącznie zweryfikowane archiwa
  `.tar.gz`. Katalog wydania, ścieżki bramy `statics/`, plik `manifest.json`
  oraz logi przygotowania pozostają nienaruszone, zainstalowane drzewa
  workerów nie są zmieniane, wycofane wydania znikają z list wydań gotowych do
  wdrożenia (`loadRelease` kończy się odrzuceniem z komunikatem `'The release archives have been retired'`),
  a wynik jest zapisywany w audycie jako `release.retention.archived` lub
  `release.retention.deferred`.

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia do obsługi kont należą do
repozytorium aplikacji. Omnitron zapewnia transport do węzłów, koordynację
wdrożeń oraz adresy kontenerów.

Środowisko kontenerów korzysta ze zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń
nazw pochodzi od zarejestrowanej nazwy projektu, zapisanej wielkimi literami,
ze znakami interpunkcyjnymi zastąpionymi podkreśleniami. Wartości używają
rzeczywistego prefiksu kontenerów stosu. Projekt o nazwie `sample` otrzymuje
więc zmienną `SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery używają
niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów
integracyjnych bez włączania jej tożsamości do frameworka.

Narzędzia TypeScript po stronie operatora mogą importować
`createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`,
`archiveBundle` oraz `StackInfrastructureManager` z modułu
`@omnitron-dev/omnitron/operations`. Jest to punkt wejścia dla serwera/CLI:
nie umieszczaj go w paczkach przeglądarkowych i pozwól demonowi przechowywać
poświadczenia transportu w jego skarbcu. Standardowe CLI oraz potoki
(pipelines) w Console pozostają interfejsem do uruchamiania i śledzenia
wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok (Pipeline) może zakończyć się powodzeniem po samym przygotowaniu
budowania. Aby ustalić, czy aktywował również docelową aplikację, sprawdź
osobno zapisany cel oraz potwierdzenie wykonania. Funkcje pomocnicze w module
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to właściwa trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy to było przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może się zakwalifikować. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia oraz pojedynczego kroku Xec, kodu wyjścia równego zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj funkcji `checkedDeploymentCatalog` na dwóch pierwszych wynikach
wykrywania ograniczonego zakresem. Odrzuca ona niepowiązane wiersze ze
starszych kontrolerów, które ignorują zakres. Zapisana trasa nie nadaje
żadnych uprawnień. Aby sprawdzić bieżący stan procesu, zapoznaj się z opisem
[działającego wydania](#understand-what-is-built-and-what-is-running).

## Zestawienie poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Budowanie przypiętych commitów projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetlenie listy artefaktów kontrolera oraz zapisanej historii wdrożeń |
| `omnitron release status <project>` | Sprawdzenie rozmieszczenia stosu, stanu procesów oraz osobnej historii wdrożeń |
| `omnitron release show <id>` | Inspekcja commitów, bramek i artefaktów |
| `omnitron release attest <id>` | Zapisanie wyników sond dla stosu |
| `omnitron release push <id>` | Wysłanie wydania do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobranie i weryfikacja zapisanego wydania |
| `omnitron release prune` | Podgląd lub wykonanie czyszczenia według polityki retencji |

Użyj opcji `--help` z wybranym poleceniem, aby wyświetlić pełny zestaw jego opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego przez wersję pakietu i skrót artefaktu. Ponowna instalacja tej samej wersji pakietu nie czyści aktualnie działającego katalogu. Ponowne otwarcie już przygotowanej publikacji zdalnej wykorzystuje jej zapisane ścieżki aplikacji (zarówno główne `directory`/`treeSha256`, jak i używane przy zarządzanym przekazaniu `requestDirectory`/`requestTreeSha256` oraz `installationDigest`) i weryfikuje pełne mapowanie katalogów, kont oraz par **przed** rozpakowaniem lub zmodyfikowaniem jakiejkolwiek aplikacji — odrzucając każdą zmienioną parę lub niezgodność katalogu zamiast przydzielać dodatkowe katalogi kolizyjne z UUID. Nieudany transfer, błąd walidacji archiwum lub nieudane sprawdzenie celu pozostawiają istniejące pliki aplikacji na miejscu. Zweryfikowane wydania nigdy nie instalują pakietów po dostarczeniu. Jawna starsza ścieżka pakietu deweloperskiego ma osobne mechanizmy sprawdzania instalacji i silnika; nie stanowi ona ścieżki awaryjnej dla odrzuconego zweryfikowanego wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK oraz ładunek aplikacji, tożsamości producenta i konsumenta, dokładny cel wykonania oraz fizyczne powiązanie z właścicielem. Ponowne użycie potwierdzenia innego właściciela jest odrzucane nawet wtedy, gdy bajty jego SDK są identyczne. Przygotowanie nie ewaluuje modułu aplikacji. Zainstalowany wpis musi przejść weryfikację potwierdzenia przed introspekcją rozruchową lub uruchomieniem skryptu; brakujące albo zmodyfikowane potwierdzenie nie może po cichu zamienić go w aplikację deweloperską.

Dla każdego węzła wszystkie wybrane artefakty muszą zostać pomyślnie zainstalowane i zmigrowane przed opublikowaniem nowych definicji rozruchowych. Jeśli jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już zostać zatwierdzone: nie jest to transakcja obejmująca wszystkie bazy danych aplikacji. Stosuj zmiany schematów kompatybilne wstecz oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydania w jawnym kontrakcie aktualizacji hosta, zachowując jego hooki, oraz zapisuje prywatne pliki rozruchowe metodą atomowej podmiany plików. Prywatna migawka rejestracji na węźle pozwala przywrócić poprzednią konfigurację po błędzie publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane; sprawdź stan zdrowia aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta zarejestrowana kopia robocza musi pozostać na rewizji A, podczas gdy jej opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji `builder` w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełne SHA rewizji A. Aktywna gałąź robocza, jej lokalna referencja gałęzi oraz HEAD muszą być zgodne. |
| `commit` | Pełne SHA rewizji B, czyli innego commita będącego potomkiem A. Lokalna referencja śledząca gałąź zdalną i gałąź ogłaszana przez zdalne źródło muszą obie wskazywać na B. |
| `remoteSha256` | Skrót SHA-256 zapisany małymi literami dla zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Zdalne źródło musi mieć jeden adres URL pobierania (fetch) i jeden identyczny adres URL wysyłania (push). |

Wydawca (issuer) buduje czystą migawkę ze zweryfikowanej referencji śledzącej, pozostawiając zarejestrowaną kopię roboczą oraz jej zależności bez zmian. Zmiana którejkolwiek rewizji albo zdalnego źródła przed wysłaniem blokuje aktualizację. Zachowuj tę samą politykę na etapach przeglądu, przygotowania, aktywacji i uzgadniania po utraconej odpowiedzi. Późniejsza zmiana gałęzi nie pozwala ustalić, czy wysłana operacja została wykonana. Przed podjęciem kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza flagę `--watch`. Pomiń `publishedSource`, aby śledzić lokalną gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie [historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Selektywne testy, kompilacje na wydawcy i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i uruchamianie selektywnych testów:** przed rozpoczęciem kompilacji sprawdź, które bramki testowe zostaną uruchomione dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego parametru `--test-scope <digest>` wiąże kompilację dokładnie z tym wyborem; pamiętaj, że płytkie klony bez historii dla `--test-base` nie pozwalają udowodnić zbioru dotkniętych elementów). Projekty obsługujące selektywne bramki udostępniają `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta mogą też wymuszać `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Kompilacje na wydawcy i pakiety rejestru offline:** deleguj budowanie wydania do wpisanego węzła wydawcy (issuer) poleceniem `omnitron release build ... --issuer <node-id> --run-id <uuid>` (lub sprawdź plan kompilacji za pomocą `omnitron release plan-build ... --capture-for --workflow --issuer ...`). W przypadku kompilacji na wydawcy dla systemu Linux x64 bez bieżącego dostępu do rejestru przekaż zweryfikowane lustro offline za pomocą `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline oraz natywnego znacznika `sourceStamp`:**
  `inspectReleaseArtifact` weryfikuje zarówno `subtree: { directory, manifestSha256, artifactSha256 }` dla statycznych kompilacji webowych, jak i `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja wbudowanego (vendored) SDK i przygotowanie wycofania:** umieść czystą rewizję Omnitron jako wbudowaną zależność poleceniem `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` i zaadoptuj ją za pomocą `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Przed przełączeniem stosu konsumenckiego na nowe wydanie SDK z rejestru przygotuj jego migawkę do wycofania za pomocą `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`, a następnie sprawdź uzyskany token przygotowania poleceniem `omnitron sdk registry --prepared <token> [--start-stopped] --check` (flagi `--prepare` i `--check` wzajemnie się wykluczają, a `--previous` wymaga `--registry-artifacts`).

### Niezmienne pule zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty przeglądarki w trakcie wdrożeń frontendu, zachowuj wcześniejsze zasoby z haszem w niezmiennej puli zasobów na hoście pod ścieżką `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz manifest SHA-256 obejmujący cały katalog. Publikacja odrzuca kolizje adresów URL o różnych bajtach, zapisuje trwały oczekujący manifest na potrzeby odzyskiwania po awarii oraz zwraca prawdziwe odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla brakujących zasobów (nigdy nie stosuje zapasowego HTML aplikacji SPA). Skrypty wdrożeniowe po stronie serwera mogą korzystać z funkcji `RemoteDeployer.carryPreviousBuildForward` (ograniczonej zakresem do właściciela), `immutableAssetsRoot(owner)`, `publishLocalAssets` oraz `verifyLocalAssets` (`LocalAssetProof`) z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramki, podczas gdy poprzednia wersja obsługuje ruch {#prepare-gateway}

W przypadku bramki bezpośredniej zażądaj wstępnego przygotowania (stagingu) podczas **pierwszego** dostarczenia Files. Ze zbudowanej kopii roboczej kontrolera z przejrzaną polityką aplikacji zatrzymaj się na etapie przygotowania, aby sprawdzić wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy pierwotna witryna nadal działa. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe. Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz przejrzane drzewa źródłowe i docelowe. Powrót również weryfikuje wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, oba węzły równorzędne muszą obsługiwać flagę `--stage-gateway-lua`. Dołącz ją obok `--stage-direct-gateway` podczas pierwszego przygotowania. W zamontowanym drzewie może zmienić się tylko jeden zwykły plik `lua/<name>.lua` o uprawnieniach `0644`. Katalog musi pozostać zamontowany tylko do odczytu w tym samym kontenerze bramki.

Podczas zachowanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje konfigurację i zezwala na jedno przeładowanie po walidacji. Musi zaobserwować stabilne nowe procesy robocze (workers) pod tym samym procesem głównym (master). Izolacja trybu konserwacji bramki (fencing) wykorzystuje atomowe operacje compare-and-set w skryptach Lua dla Redis na kluczach wdrożenia i powiadomienia, a zarówno aktualizacje hosta, jak i wdrożenia aplikacji weryfikują ścieżki `/` oraz `/api/main/health` (wymagając JSON z polem `status: "online"` i odrzucając zapasowy HTML aplikacji SPA) w ramach jednej generacji bramki i tokenu sondy. Wysyłka wdrożenia aplikacji wykorzystuje `OmnitronProject.dispatchReviewedRelease` (wiążąc jednorazowe liczniki prób kontrolera, aby przerwane wysłanie mogło zostać jednokrotnie bezpiecznie wznowione, wymagając 3 świeżych poprawnych obserwacji w odstępie co najmniej 5 sekund oraz weryfikując `builder.sdk` i uchwyty puli procesów roboczych); bezobsługowe wdrożenia w systemie Linux można również uruchamiać za pomocą `pnpm exec xec update deploy <policy>`. Jeśli brakuje odpowiedzi lub procesy robocze odbiegają od oczekiwanego stanu, zachowaj obie kompilacje, zapis zatrzymania oraz dziennik odbiorcy. Przed wykonaniem kolejnego działania uzgodnij operację. Nie powtarzaj przeładowania.

Jeśli przesyłanie dla bramki bezpośredniej zostanie odrzucone przed publikacją, odbierające CLI kończy działanie błędem `GATEWAY_UPLOAD_REFUSED` i zachowuje dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających aplikacji. Zarówno kontroler, jak i odbierające CLI mogą przejrzeć pojedynczą ponowną próbę obejmującą wyłącznie zasoby statyczne:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Podczas przeglądu i ponownej próby pomiń flagi `--stage-direct-gateway` oraz `--stage-gateway-lua`; Xec odtwarza pierwotne dane wejściowe stagingu z dziennika przygotowania. Przegląd weryfikuje oryginalne żądanie, oba zainstalowane drzewa aplikacji u odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1 sprawdza pojedynczy nienaruszony odrzucony plik przesyłania pasujący pod względem rozmiaru archiwum i skrótu SHA-256; protokół 2 weryfikuje typowaną pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo statyczne bez ponownej instalacji aplikacji, przełączania selektora ani przeładowywania bramki.

W przypadku lokalnego stosu w drzewie roboczym z zachowanymi kontenerami zobacz [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git i aktywnych zamontowanych plików. Po zimnym uruchomieniu (cold boot) na wyłączonym lokalnym stosie bez aktywnego monitora infrastruktury najpierw przejrzyj zachowane kontenery poleceniem `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (które ustawia `coldGateway: true` i wymaga jawnego parametru `--review <digest>`, aby zapisać `retainedGatewaySha256`), a następnie uruchom `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Potwierdzenie zimnej bramki pozostawia aplikacje zatrzymane (`savedStart: null`, `launch: "separate-review-required"`) i nie autoryzuje ich uruchomienia, aktualizacji SDK, wykonania kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby publiczne. Wybierz jedno ID węzła lub flagę `--local` i przekaż `--request` z właścicielem oraz przypiętymi inwentarzami źródeł. Potwierdzenie raportuje pliki dodane i użyte ponownie. Dzięki temu stare paczki (chunki) z haszem pozostają dostępne dla przeglądarek po przełączeniu.

Protokół wdrożeniowy korzysta z ukrytych poleceń odbiorcy uruchamianych jako przypisane konto usługi z prywatnymi deskryptorami archiwów `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolami tożsamości deskryptorów przed publikacją: `omnitron fleet verify-published` weryfikuje oba zainstalowane drzewa aplikacji i dowód właściciela, `omnitron fleet probe-static` sprawdza konto usługi oraz prywatny katalog blokad, `omnitron fleet receive-static` strumieniowo odbiera i waliduje archiwum przez standardowe wejście (stdin), `omnitron fleet review-static` bada dowód odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza lub przełącza bezpośredni selektor, a `omnitron fleet gateway-operation` obsługuje zatwierdzoną publikację. Uruchamiaj przejrzany przepływ wdrożeniowy zamiast wywoływać te narzędzia robocze ręcznie. Zobacz [przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md).

W przypadku addytywnych migracji PostgreSQL wymagających wstępnego przygotowania zgodnego wydania powrotnego z tym samym SDK (`xec recovery-handlers`), weryfikacji historycznych programów migracyjnych z rejestru (`reviewRegistryCliRelease`) oraz koordynacji z zarejestrowanym właścicielem danych PostgreSQL (`xec migrate-release`) zobacz sekcję [Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje obsługiwany inwentarz z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona jest przechwytywany i ponownie używany podczas kontrolowanego restartu, bez zmiany globalnego linku Node na hoście. Aktualizacje systemd zachowują powiązanie środowiska uruchomieniowego przechwyconej jednostki. Po przywróceniu kontrole stanu specyficzne dla aplikacji muszą zakończyć się pomyślnie.

Nowe węzły bez środowiska uruchomieniowego domyślnie używają Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Sprawdź zgodność silnika aplikacji i użyj środowiska uruchomieniowego lub konfiguracji nadzorcy o jawnie określonym zakresie podczas aktualizacji hosta, na którym działa inne oprogramowanie.
