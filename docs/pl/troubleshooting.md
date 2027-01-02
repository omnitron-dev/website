---
sidebar_position: 4
id: "pl/troubleshooting"
slug: "/pl/docs/troubleshooting"
title: "FAQ i rozwiązywanie problemów"
description: "Najczęstsze pytania i problemy występujące w całym stosie technologicznym."
locale: "pl"
canonicalId: "troubleshooting"
canonicalSha256: "98c6f2d1c2c82be0"
---

# FAQ i rozwiązywanie problemów {#faq-troubleshooting}

W przypadku błędu `E401`, brakujących wersji pakietów, błędów spójności pliku lockfile lub minimalnego wieku wydania zacznij od [diagnostyki rejestru](./getting-started/package-registry.md#troubleshooting).

Najczęściej pojawiające się pytania i błędy. Strony poszczególnych modułów
zawierają własne sekcje „Antywzorce” — ta strona gromadzi
zagadnienia przekrojowe.

## FAQ {#faq}

### Dlaczego dekoratory? {#why-decorators}

Titan odczytuje deklaracje serwisów, modułów i wstrzykiwania zależności z dekoratorów TypeScriptu. W opublikowanej konfiguracji włącz `experimentalDecorators` oraz `emitDecoratorMetadata` i zaimportuj `reflect-metadata` przed uruchomieniem aplikacji (bootstrappingiem). Jawne tokeny identyfikują interfejsy w czasie wykonania. [Szybki start](./getting-started/quickstart.md) · [Wstrzykiwanie zależności](./titan/di/overview.md)

### Dlaczego własny kontener DI (Nexus)? {#why-a-custom-di-container-nexus}

Nexus zarządza dostawcami (providers) wewnątrz Titan. Token określa, co należy rozwiązać, dostawca opisuje, jak utworzyć instancję, a zakres (scope) kontroluje czas jej życia. Pula połączeń bazy danych może istnieć przez cały czas działania aplikacji, podczas gdy kontekst żądania należy do pojedynczego wywołania. [Deklaracje dostawców](./titan/di/providers.md) · [Zakresy](./titan/di/scopes.md)

### Dlaczego MessagePack zamiast JSON w warstwie sieciowej? {#why-messagepack-over-json-for-the-wire}

Protokół binarny Netron wykorzystuje format MessagePack. Obie strony muszą uzgodnić typy rozszerzeń, gdy wartość wykracza poza zwykłą liczbę, łańcuch znaków, obiekt lub tablicę. Titan rejestruje kodeki dla takich typów jak `Date`, `Map` i `BigInt`. Rozmiar zakodowanych danych zależy od samych komunikatów. [Typy sieciowe i kody rozszerzeń](./titan/netron/serialization.md)

### Dlaczego jeden daemon zamiast sidecarów dla każdej aplikacji? {#why-one-daemon-not-per-app-sidecars}

Każdy węzeł udostępnia jedną płaszczyznę sterowania (control plane) dla zarejestrowanych aplikacji. CLI i Console używają Netron do odczytu statusu oraz zlecania operacji cyklu życia. Przy wykonaniu rezydentnym właściciel (owner) utrzymuje procesy aplikacji, a guardian nadzoruje backend. Pozwala to zachować działające aplikacje podczas podmiany backendu. [Ilustrowana architektura węzła](./omnitron/architecture.md) · [Podmiana backendu](./omnitron/backend-handoff.md)

### Dlaczego monorepo? {#why-monorepo}

Przestrzeń robocza (workspace) pozwala opiekunom projektu wspólnie zmieniać kontrakt usługi, jej klienta i testy. Aplikacje w osobnych repozytoriach mogą publikować współdzielone typy jako pakiet. W obu układach nadal potrzebny jest plan kompatybilności, gdy klient i serwer są wdrażane niezależnie. [Układ przestrzeni roboczej](./foundations/monorepo.md)

### Czy Titan jest gotowy na produkcję? {#is-titan-production-ready}

Zweryfikuj ścieżki, od których zależy Twoja aplikacja. Przetestuj uruchamianie, łagodne zamykanie (graceful shutdown), awarie zależności, migracje i odzyskiwanie sprawności pod reprezentatywnym obciążeniem. Przewodnik gotowości zawiera listę testów kontrolnych, a strona kompatybilności wskazuje obsługiwane środowiska uruchomieniowe. [Gotowość produkcyjna](./deployment/production-readiness.md) · [Kompatybilność](./reference/compatibility.md)

### Dlaczego brakuje modułu X? {#why-isnt-there-x-module}

[Mapa modułów](./titan/modules/module-map.mdx) zawiera listę opublikowanych integracji i ich zakresów odpowiedzialności. W przypadku funkcjonalności specyficznej dla aplikacji zadeklaruj jej dostawców, zależności i cykl życia jako moduł Titan. [Tworzenie modułu](./titan/modules-system/authoring-modules.md)

### Czy mogę używać Bun lub Deno? {#can-i-use-bun-or-deno}

Daemon Omnitron działa w środowisku Node.js. Niektóre pakiety biblioteczne testują również wybrane API w Bun i Deno. Sprawdź konkretną parę pakietu i środowiska uruchomieniowego importowaną przez Twoją aplikację. [Pokrycie międzyśrodowiskowe](./testing/cross-runtime.md) · [Kompatybilność](./reference/compatibility.md)

### Jak działa cennik / licencjonowanie? {#how-does-pricing--licensing-work}

Publiczne repozytorium Omnitron jest udostępniane na licencji MIT. Licencja określa warunki korzystania z kodu i jego dystrybucji. Hosting, domeny oraz wszelkie włączone usługi zewnętrzne stanowią osobne koszty. [Licencja](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### Kiedy NIE należy używać tego stosu? {#when-should-i-not-use-this-stack}

Wybieraj tylko te pakiety, których potrzebuje Twój projekt. Lumen może opublikować statyczną witrynę na zwykłym hostingu WWW. Xec może uruchamiać pojedynczą automatyzację niezależnie. Przeglądarka może wywoływać Netron przez `netron-browser` bez Reacta. Nadzorca (supervisor) ma sens wtedy, gdy potrzebujesz trwałej płaszczyzny sterowania dla procesów i infrastruktury. [Zastosowania Lumen](./lumen/use-cases.md) · [Szablony startowe projektów](./omnitron/projects.md#choose-a-project) · [Kompatybilność](./reference/compatibility.md)

## Rozwiązywanie problemów {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Kontener nie mógł znaleźć dostawcy dla tokena `X`. Przyczyny:

| Przyczyna | Rozwiązanie |
| --------- | ----------- |
| Moduł nie został zaimportowany | Dodaj go do `imports: [...]` w module nadrzędnym |
| Brak dostawcy | Dodaj `{provide: TOKEN, useClass: ...}` do `providers: [...]` |
| Zależność cykliczna | Przeanalizuj ścieżkę zależności i wyodrębnij wspólnego dostawcę lub wprowadź jawną granicę |
| Zainstalowane dwie wersje `@omnitron-dev/titan` | `pnpm why @omnitron-dev/titan` — powinno zgłosić jedną rozwiązaną wersję |
| Błędne odwołanie do modułu (np. importowanie aplikacji `Foo`, gdy usługa znajduje się w `Bar`) | Użyj `app.resolve(TOKEN)` do inspekcji, a następnie prześledź deklaracje |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Ten komunikat pojawia się podczas uruchamiania aplikacji w trybie
module-worker Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Przyczyna: aplikacja przypięła inną wersję `@omnitron-dev/titan`
niż daemon **lub** przestrzeń robocza ma równoległe katalogi
`node_modules` rozwiązujące zależności w inny sposób.

Rozwiązanie: wykonaj `pnpm dedupe`, a następnie `pnpm why @omnitron-dev/titan` —
polecenie musi zwrócić jedną rozwiązaną wersję. Jeśli tak nie jest, ujednolić
zakresy zależności peer-dependency między pakietami.

### Aplikacja uruchamia się, ale pierwsze żądanie zawiesza się {#app-boots-but-first-request-hangs}

Prawdopodobnie ciężka usługa nie została jeszcze zainicjalizowana. Wczytaj ją
zachłannie (eager-load) w `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Zobacz [Dobre praktyki / Zachłanne ładowanie ciężkich usług](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher uruchamia się bez przerwy w trybie dev {#watcher-fires-constantly-in-dev}

Najpierw zidentyfikuj rodzaj watchera. Aplikacje bootstrap korzystają z grafu
importów esbuild; aplikacje oparte na poleceniach używają watchera systemu
plików. Pliki testowe, zależności oraz katalogi z wygenerowanymi wynikami są
domyślnie ignorowane przez watcher systemu plików, w tym `node_modules`, `dist`,
`.turbo`, `coverage` oraz `.next`.

Dodatkowe reguły ignorowania to **segmenty ścieżki**, a nie wyrażenia glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Nie używaj `**/dist/**`: nie jest to pasujący segment. Sprawdź zmienioną ścieżkę
w logu i usuń nadmiarowy watcher, zamiast obserwować wygenerowane wyniki z
zewnętrznych pakietów aplikacji bootstrap. Zobacz
[rozwój ze współdzieloną przestrzenią roboczą](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pakiet źródłowy przestrzeni roboczej powoduje błąd podczas odczytu definicji bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jeśli pakiet eksportujący kod źródłowy importuje sąsiedni moduł `.js`, który
istnieje wyłącznie jako plik TypeScript, zwykłe ładowanie przez Node nie
wystarczy. Czytnik definicji musi skompilować ten graf przestrzeni roboczej z
tą samą polityką, której używa bundler aplikacji. Dekoratory oraz właściwości
parametrów (parameter properties) również wymagają kompilacji; sama zmiana
rozszerzenia w imporcie nie spełnia tego kontraktu.

Sprawdź aktywnego właściciela (owner) oraz backend za pomocą
`omnitron backend status`. Przekazanie backendu (handoff) zachowuje załadowany
kod właściciela. Przed uruchomieniem obciążeń zweryfikuj ścieżkę źródeł
deweloperskich względem dokładnego środowiska uruchomieniowego właściciela;
każdą wymaganą podmianę właściciela wykonuj wyłącznie w oparciu o konkretny plan
wstrzymania i wycofania zmian (rollback). Nie kopiuj plików JavaScript do
katalogów źródłowych ani nie podmieniaj na stałe wydania, deklarując
jednocześnie, że obserwowanie źródeł backendu jest włączone.

### "Daemon already running" {#daemon-already-running}

Uruchom `omnitron backend status` oraz `omnitron status`, aby zidentyfikować obsługujący backend, jego właściciela oraz uruchomione aplikacje. Sam identyfikator procesu nie pozwala ustalić własności po restarcie. W przypadku przerwanej aktualizacji środowiska uruchomieniowego sprawdź zapisany plan za pomocą `omnitron runtime update status`; jego potwierdzenie (receipt) wskazuje obsługiwaną akcję odzyskiwania. [Cykl życia daemona](./omnitron/daemon.md) · [Aktualizacje środowiska uruchomieniowego](./omnitron/cli.md#local-runtime-updates)

### Niestabilność heartbeat / discovery (flapping) {#heartbeat--discovery-flapping}

Zidentyfikuj warstwę, która zgłosiła utratę połączenia. Polecenie `omnitron node check` testuje połączenie zarejestrowanego węzła. Aplikacja korzystająca z Titan Discovery utrzymuje w swoim rejestrze własny heartbeat oraz TTL. Porównaj rzeczywiste odstępy między sygnałami heartbeat, opóźnienia rejestru i skonfigurowany czas TTL przed zmianą progów. [Strojenie TTL w Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Budowanie kończy się błędem "broken anchor" {#build-fails-with-broken-anchor}

Odnośniki Markdown w Lumen używają identyfikatorów kotwic (anchor ID)
generowanych na podstawie nagłówków. Jeśli linkujesz do `#someAnchor`, a
nagłówek to `## Some long heading`, właściwa kotwica ma postać
`#some-long-heading`.

Rozwiązanie: dopasuj kotwicę do automatycznie wygenerowanego sluga. Uruchom
budowanie; ostrzeżenie wskaże rozwiązaną ścieżkę.

### Komponent React przerysowuje się zbyt często {#react-component-re-renders-too-often}

Najpierw odróżnij renderowanie w Reactcie od żądania sieciowego, korzystając z panelu Network w przeglądarce. Netron React wylicza klucz pamięci podręcznej na podstawie usługi, metody oraz zserializowanych argumentów. Nowo zaalokowana tablica zawierająca te same wartości nadal może identyfikować to samo zapytanie.

Jeśli żądanie się powtarza, sprawdź klucz, ponowne montowanie komponentów (remounts), `staleTime`, unieważnianie pamięci podręcznej oraz ustawienia ponownego pobierania (refetch). Jeśli klucz i liczba żądań są stabilne, użyj profilera Reacta, aby znaleźć stan lub renderowanie rodzica, które uległy zmianie. [Pamięć podręczna zapytań i opcje ponownego pobierania](./frontend/netron/caching.md#cache-key)

### Błąd TypeScript "Type X is not assignable to type Y" po zmianie po stronie serwera {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Porównaj argumenty po stronie wywołującego oraz typ zwracany z nową deklaracją usługi. Zaktualizuj konsumenta i jego testy zgodnie z docelowym kontraktem. Jeśli klienci i serwery są wdrażane niezależnie, wprowadź kompatybilny okres przejściowy przed wymuszeniem nowego kształtu danych. [Kontrakty usług](./titan/netron/services.md)

### "Maximum call stack exceeded" w middleware {#maximum-call-stack-exceeded-in-middleware}

Rekurencyjne middleware — zazwyczaj middleware wywołujące `next()`,
które ponownie wchodzi w to samo middleware (brak warunku stopu,
nieskończone ponawianie).

Rozwiązanie: ogranicz liczbę ponowień i upewnij się, że `next()` jest
wywoływane dokładnie raz na wywołanie.

### Aplikacja webowa zgłasza ChunkLoadError po wdrożeniu {#webapp-shows-chunkloaderror-after-deploy}

Stary plik HTML zapisany w pamięci podręcznej przeglądarki użytkownika próbuje
pobrać usunięte chunki JS z poprzedniego wydania.

Rozwiązania (zastosuj oba jednocześnie):
1. **Utrzymuj poprzednie zahaszowane chunki dostępne między wydaniami:** przenieś
   zasoby z poprzedniego budowania do niemodyfikowalnej puli statycznych zasobów
   hosta za pomocą `omnitron --json fleet publish-assets` (lub
   `carryPreviousBuildForward` / `publishLocalAssets` — zobacz
   [Niemodyfikowalne pule zasobów statycznych](./omnitron/releases.md#immutable-static-asset-pools))
   i dla brakujących zasobów zwracaj prawdziwy status `404` z nagłówkiem
   `Cache-Control: no-store` zamiast fallbacku HTML SPA.
2. **Bezpiecznie odzyskuj stan w przeglądarce:** użyj `useUpdateMonitor` /
   `isChunkLoadError` z Prism (lub globalnego nasłuchiwacza
   `error`/`unhandledrejection`), aby przeładować stronę raz na sesję, gdy
   aktywny bundle zostanie zastąpiony nowszym.

### Ingress hosta utknął w stanie `recoveryPending` lub występuje konflikt generacji {#host-ingress-recovery-pending}

Przerwane polecenie `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover` lub `remove` pozostawia trwały dziennik publikacji
(publication journal) albo inny operator zwiększył numer generacji ingressa
hosta przed uruchomieniem Twojego `apply`.

- Najpierw sprawdź stan: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Jeśli po awarii lub nieudanym przeładowaniu flaga `recoveryPending` ma wartość
  true, jawnie uzgodnij dziennik poleceniem `omnitron --json infra ingress recover`
  przed ponowną próbą jakiegokolwiek wdrożenia.
- W przypadku konfliktu generacji odczytaj stan ponownie, uruchom
  `infra ingress validate` z nową wartością `expectedGeneration` i zastosuj
  wyłącznie swój manifest właściciela `(project, stack, app)`. Zobacz
  [Publiczny ingress zarządzany przez hosta](./omnitron/infrastructure.md#host-owned-public-ingress).

### Aktualizacja backendu lub przeładowanie lokalnej bramy zablokowane po przerwaniu {#backend-upgrade-recovery}

- Jeśli kandydujący backend uległ awarii po opublikowaniu swojego certyfikatu
  lub zakończył działanie w stanie wstrzymania `unconfirmed`, sprawdź plan
  odzyskiwania za pomocą `omnitron backend installation --recovery` oraz
  `omnitron backend recover <checkpoint> --certified-candidate --check` (lub
  `omnitron backend recover --current-state --check`), a następnie zastosuj
  wyłącznie pasujący skrót przeglądu (`--review <digest>`). Zobacz
  [Przekazywanie backendu](./omnitron/backend-handoff.md).
- Jeśli restart lokalnego Dockera zerwał połączenia upstream bramy przy
  niezmienionym checkoucie, wyświetl podgląd odzyskiwania za pomocą
  `omnitron stack revalidate <project> <stack> --checkout-restart` i zastosuj
  pasujący skrót przeglądu (`--review <sha256>`). Gdy jednocześnie wdrażasz
  zmianę w `lua/*.lua` między dwoma różnymi pełnymi skrótami Git SHA, wyświetl
  podgląd za pomocą
  `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`
  i zastosuj z `--review <sha256>`.

### Redis "ECONNREFUSED" podczas uruchamiania w trybie dev {#redis-econnrefused-on-dev-boot}

Kontener infrastruktury nie działa. Wykonaj jedną z poniższych czynności:

- `omnitron up` (automatycznie uruchamia infrastrukturę).
- `omnitron infra up` (uruchamia samą infrastrukturę).
- Sprawdź `omnitron infra status` (alias `ps`).

### Migracja bazy danych zablokowana {#database-migration-locked}

Runner nie mógł uzyskać blokady migracji. Sprawdź trwające już wdrożenie oraz status migracji dla tej samej bazy danych. W PostgreSQL widok `pg_locks` wskazuje właścicieli blokad doradczych (advisory locks), a `pg_stat_activity` identyfikuje ich sesje. Blokady doradcze na poziomie sesji są zwalniane po zakończeniu połączenia, które je utrzymuje. Funkcja `pg_advisory_unlock_all()` działa wyłącznie dla sesji, która ją wywołuje.

Pozwól aktywnej migracji się zakończyć lub skorzystaj z procedury odzyskiwania należącej do wdrożenia będącego właścicielem blokady. Gdy właściciel zakończy pracę, przed ponowną próbą zweryfikuj historię migracji oraz sumy kontrolne. [Migracje w Omnitron](./omnitron/migrations.md) · [Blokady doradcze PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Endpoint kondycji (health endpoint) odpowiada dłużej niż `health.timeout`
(domyślnie 5 s).

Przyczyny:
- Sonda wykonuje rzeczywiste zapytanie do bazy danych — powinna korzystać z
  buforowanego podsumowania kondycji.
- Jeden ze wskaźników zawiesza się — uruchom `omnitron health-check <app>`, aby
  uzyskać szczegółowy raport dla każdej sondy i zlokalizować wolny wskaźnik.

Rozwiązanie: wstępnie buforuj wynik kontroli kondycji; ustaw limity czasu dla
poszczególnych wskaźników.

### "JWT expired", mimo że właśnie się zalogowałem {#jwt-expired-but-i-just-signed-in}

Porównaj czas zegara weryfikatora z usługą wystawiającą token oraz zestaw pola wygaśnięcia (expiry) i początku ważności tokena ze skonfigurowaną tolerancją rozbieżności zegarów (skew tolerance). Przechowuj token w zaufanych narzędziach aplikacji. Najpierw skoryguj dryf zegara, a następnie sprawdź czas życia tokena dostępu oraz obsługę jego odświeżania. [Wydawanie i rotacja tokenów](./auth/token-issuance.md)

### Polecenie CLI nic nie zwraca {#cli-command-returns-nothing}

Użyj flagi `--json`, aby zobaczyć surowe dane wyjściowe. Większość poleceń
pomija wyjście, jeśli nie ma nic do wyświetlenia.

```bash
omnitron --json status
```

### Pull request nie przechodzi CI na niepowiązanym teście {#pull-request-fails-ci-on-unrelated-test}

Sprawdź, czy testy nie współdzielą stanu. Najczęstsze przyczyny:
- Nieprzywrócone `vi.useFakeTimers()` — wycieka do kolejnego testu.
- Stan współdzielonego mocka (singleton) — wywołaj `vi.clearAllMocks()` w `beforeEach`.
- Wiersz w bazie danych pozostały po teście bez wycofania transakcji (rollback).
- Zapisy w systemie plików poza katalogiem `tmp/`.

Uruchom nieudany test w izolacji: `vitest run path/to/file.test.ts -t 'test name'`.

## Gdzie szukać dalej {#where-to-look-next}

Jeśli powyższe pytania nie pomogły:

| Objaw | Strona |
| ----- | ------ |
| Problem specyficzny dla modułu | Strona modułu → sekcja „Antywzorce” |
| Problem z RPC / protokołem sieciowym | [Transporty Netron](./frontend/netron/transports.md) + [błędy](./frontend/netron/errors.md) |
| Problem z uwierzytelnianiem / autoryzacją | [Auth i RBAC](./omnitron/auth-rbac.md) |
| Daemon nie chce się uruchomić | [Daemon](./omnitron/daemon.md) |
| Problem z testami | [Testowanie](./testing/index.md) |
| Niska wydajność / wysokie użycie CPU | [Obserwowalność](./omnitron/observability.md) |
| Infrastruktura (Postgres/Redis) | [Infrastruktura](./omnitron/infrastructure.md) |
| Komponent renderuje się nieprawidłowo | [Komponenty Prism](./frontend/prism/components.md) |
| Chcesz przesłać poprawkę | [Współpraca](./community/contributing.md) |

## Zobacz też {#see-also}

- [Porównanie](./comparison.md) — kontekst i uzasadnienie wyboru tego stosu
- [Dobre praktyki](./omnitron/best-practices.md) — wzorce zapobiegające
  większości powyższych problemów
- [Architektura](./foundations/architecture.md) — jak łączą się poszczególne warstwy
