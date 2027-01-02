---
sidebar_position: 4
id: "pl/troubleshooting"
slug: "/pl/docs/troubleshooting"
title: "FAQ + Rozwiązywanie problemów"
description: "Najczęstsze pytania i typowe problemy w całym stosie."
locale: "pl"
canonicalId: "troubleshooting"
canonicalSha256: "ac0d472ed150c198"
---

# FAQ + Rozwiązywanie problemów {#faq-troubleshooting}

W przypadku błędu `E401`, brakujących wersji pakietów, błędów integralności pliku lockfile lub błędu minimalnego wieku wydania zacznij od [diagnostyki rejestru](./getting-started/package-registry.md#troubleshooting).

Pytania i błędy, które pojawiają się najczęściej. Strony poszczególnych
modułów zawierają sekcję „Antywzorce” — ta strona gromadzi
zagadnienia przekrojowe.

## FAQ {#faq}

### Dlaczego dekoratory? {#why-decorators}

Titan odczytuje deklaracje serwisów, modułów i wstrzykiwania zależności z dekoratorów TypeScriptu. W przypadku opublikowanej konfiguracji włącz `experimentalDecorators` oraz `emitDecoratorMetadata` i zaimportuj `reflect-metadata` przed uruchomieniem aplikacji (bootstrappingiem). Jawne tokeny identyfikują interfejsy w czasie wykonywania. [Szybki start](./getting-started/quickstart.md) · [Wstrzykiwanie zależności](./titan/di/overview.md)

### Dlaczego własny kontener DI (Nexus)? {#why-a-custom-di-container-nexus}

Nexus zarządza providerami w ramach Titan. Token określa, co ma zostać rozwiązane, provider opisuje, jak to utworzyć, a zakres (scope) kontroluje czas życia instancji. Pula połączeń do bazy danych może istnieć przez cały czas działania aplikacji, podczas gdy kontekst żądania należy do pojedynczego wywołania. [Deklaracje providerów](./titan/di/providers.md) · [Zakresy](./titan/di/scopes.md)

### Dlaczego MessagePack zamiast JSON w warstwie transportowej? {#why-messagepack-over-json-for-the-wire}

Binarny protokół Netron używa formatu MessagePack. Obie strony muszą uzgodnić typy rozszerzeń (extension types), gdy wartość wymaga czegoś więcej niż zwykłej liczby, ciągu znaków, obiektu czy tablicy. Titan rejestruje kodeki dla takich typów wartości jak `Date`, `Map` i `BigInt`. Rozmiar zakodowanych danych zależy od konkretnych komunikatów. [Typy przesyłowe i kody rozszerzeń](./titan/netron/serialization.md)

### Dlaczego jeden demon zamiast sidecarów dla każdej aplikacji? {#why-one-daemon-not-per-app-sidecars}

Każdy węzeł udostępnia jedną płaszczyznę sterowania (control plane) dla zarejestrowanych aplikacji. Narzędzia CLI oraz Console korzystają z Netron, aby odczytywać status i zlecać operacje cyklu życia. W trybie wykonania rezydentnego właściciel (owner) utrzymuje procesy aplikacji, a nadzorca (guardian) nadzoruje backend. Dzięki temu podmiana backendu pozwala zachować działające aplikacje. [Ilustrowana architektura węzła](./omnitron/architecture.md) · [Podmiana backendu](./omnitron/backend-handoff.md)

### Dlaczego monorepo? {#why-monorepo}

Workspace pozwala opiekunom projektu wspólnie zmieniać kontrakt usługi, jej klienta oraz odpowiadające im testy. Aplikacje w osobnych repozytoriach mogą publikować współdzielone typy jako pakiet. Każdy z tych układów nadal wymaga planu kompatybilności, gdy klient i serwer są wdrażane niezależnie. [Struktura workspace](./foundations/monorepo.md)

### Czy Titan jest gotowy do użycia produkcyjnego? {#is-titan-production-ready}

Zweryfikuj ścieżki, od których zależy Twoja aplikacja. Przetestuj uruchamianie, kontrolowane zamykanie (graceful shutdown), awarie zależności, migracje oraz odzyskiwanie sprawności pod reprezentatywnym obciążeniem. Przewodnik gotowości zawiera listę testów kontrolnych, a strona kompatybilności wskazuje obsługiwane środowiska uruchomieniowe. [Gotowość produkcyjna](./deployment/production-readiness.md) · [Kompatybilność](./reference/compatibility.md)

### Dlaczego nie ma modułu X? {#why-isnt-there-x-module}

[Mapa modułów](./titan/modules/module-map.mdx) zawiera listę opublikowanych integracji oraz ich zakresy odpowiedzialności. W przypadku funkcji specyficznych dla danej aplikacji zadeklaruj jej providery, zależności i cykl życia jako moduł Titan. [Tworzenie modułu](./titan/modules-system/authoring-modules.md)

### Czy mogę używać Bun lub Deno? {#can-i-use-bun-or-deno}

Demon Omnitron działa na Node.js. Niektóre pakiety biblioteczne testują również wybrane API w środowiskach Bun i Deno. Sprawdź zgodność pary pakietu i środowiska uruchomieniowego, którą importuje Twoja aplikacja. [Pokrycie między środowiskami uruchomieniowymi](./testing/cross-runtime.md) · [Kompatybilność](./reference/compatibility.md)

### Jak działa cennik i licencjonowanie? {#how-does-pricing--licensing-work}

Publiczne repozytorium Omnitron jest udostępniane na licencji MIT. Licencja ta określa warunki korzystania z kodu i jego rozpowszechniania. Hosting, domeny oraz wszelkie zewnętrzne usługi, które włączysz, stanowią osobne koszty. [Licencja](https://github.com/omnitron-dev/omni/blob/v0.4.47/LICENSE)

### Kiedy NIE należy używać tego stosu? {#when-should-i-not-use-this-stack}

Wybierz te pakiety, których faktycznie potrzebuje Twój projekt. Lumen potrafi opublikować statyczną witrynę na zwykłym hostingu WWW. Xec może uruchomić pojedynczą automatyzację niezależnie. Przeglądarka może wywoływać Netron przez `netron-browser` bez użycia React. Nadzorca (supervisor) jest przydatny wtedy, gdy potrzebujesz trwałej płaszczyzny sterowania dla procesów i infrastruktury. [Zastosowania Lumen](./lumen/use-cases.md) · [Szablony startowe projektów](./omnitron/projects.md#choose-a-project) · [Kompatybilność](./reference/compatibility.md)

## Rozwiązywanie problemów {#troubleshooting}

### Błąd "Cannot resolve token X" {#cannot-resolve-token-x}

Kontener nie mógł znaleźć dostawcy (providera) dla tokena `X`. Przyczyny:

| Przyczyna | Rozwiązanie |
| ----- | --- |
| Moduł nie został zaimportowany | Dodaj go do `imports: [...]` modułu nadrzędnego |
| Brak dostawcy | Dodaj `{provide: TOKEN, useClass: ...}` do `providers: [...]` |
| Zależność cykliczna | Przeanalizuj ścieżkę zależności i wydziel wspólnego dostawcę lub wprowadź jawną granicę |
| Zainstalowane dwie wersje `@omnitron-dev/titan` | `pnpm why @omnitron-dev/titan` — powinno zwrócić jedną rozwiązaną wersję |
| Błędne odwołanie do modułu (np. importowanie aplikacji `Foo`, gdy serwis znajduje się w `Bar`) | Użyj `app.resolve(TOKEN)` do inspekcji, a następnie prześledź deklaracje |

### Błąd "Container class identity mismatch" {#container-class-identity-mismatch}

Ten błąd pojawia się podczas uruchamiania aplikacji w trybie
module-worker w Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Przyczyna: aplikacja przypięła inną wersję `@omnitron-dev/titan`
niż demon **lub** obszar roboczy ma równoległe katalogi
`node_modules`, które rozwiązują zależności w różny sposób.

Rozwiązanie: wykonaj `pnpm dedupe`, a następnie `pnpm why @omnitron-dev/titan` — musi
zwrócić jedną rozwiązaną wersję. Jeśli nie, ujednolić zakresy
`peerDependencies` między pakietami.

### Aplikacja uruchamia się, ale pierwsze żądanie zawiesza się {#app-boots-but-first-request-hangs}

Prawdopodobnie ciężki serwis nie został jeszcze zainicjalizowany. Załaduj go
chętnie (eager-load) w `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Zobacz [Dobre praktyki / Chętne ładowanie ciężkich serwisów](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher uruchamia się bez przerwy w trybie dev {#watcher-fires-constantly-in-dev}

Najpierw zidentyfikuj watchera. Aplikacje bootstrap używają grafu importów narzędzia esbuild;
aplikacje oparte na poleceniach korzystają z watchera systemu plików. Pliki testowe, zależności
oraz generowane katalogi wyjściowe są domyślnie ignorowane przez watcher systemu plików,
w tym `node_modules`, `dist`, `.turbo`, `coverage` i `.next`.

Dodatkowe wykluczenia to **segmenty ścieżek**, a nie wyrażenia glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Nie używaj `**/dist/**`: nie jest to pasujący segment. Sprawdź zmienioną ścieżkę w
logu i usuń nadmiarowego watchera zamiast obserwować wygenerowane dane wyjściowe
z zewnętrznych pakietów aplikacji bootstrap. Zobacz
[rozwój ze współdzielonymi pakietami obszaru roboczego](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pakiet źródłowy obszaru roboczego kończy się błędem podczas odczytu definicji bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jeśli pakiet eksportujący źródła importuje sąsiedni moduł `.js`, który istnieje wyłącznie jako
TypeScript, zwykłe ładowanie w Node nie wystarczy. Czytnik definicji musi
skompilować ten graf obszaru roboczego z taką samą polityką jak bundler aplikacji.
Dekoratory i właściwości parametrów (parameter properties) również wymagają kompilacji; sama zmiana
rozszerzenia importu nie rozwiązuje tego kontraktu.

Sprawdź aktywnego właściciela oraz backend za pomocą `omnitron backend status`.
Przekazanie backendu (handoff) zachowuje załadowany kod właściciela. Zweryfikuj deweloperską
ścieżkę źródłową względem dokładnego środowiska uruchomieniowego właściciela przed uruchomieniem obciążeń; każdą
wymaganą wymianę właściciela zabezpiecz konkretnym planem wstrzymania i wycofania zmian (rollback). Nie
kopiuj plików JavaScript do katalogów źródłowych ani nie podmieniaj na sztywno wydania, twierdząc,
że obserwowanie źródeł backendu jest włączone.

### Błąd "Daemon already running" {#daemon-already-running}

Uruchom `omnitron backend status` i `omnitron status`, aby zidentyfikować obsługujący backend, jego właściciela oraz działające aplikacje. Sam identyfikator procesu nie pozwala ustalić własności po restarcie. W przypadku przerwanej aktualizacji środowiska uruchomieniowego sprawdź zapisany plan poleceniem `omnitron runtime update status`; jego potwierdzenie wskazuje obsługiwaną akcję odzyskiwania. [Cykl życia demona](./omnitron/daemon.md) · [Aktualizacje środowiska uruchomieniowego](./omnitron/cli.md#local-runtime-updates)

### Niestabilność heartbeat / discovery (flapping) {#heartbeat--discovery-flapping}

Zidentyfikuj warstwę, która zgłosiła utratę połączenia. `omnitron node check` testuje połączenie z zarejestrowanym węzłem. Aplikacja korzystająca z Titan Discovery utrzymuje własny heartbeat i TTL w swoim rejestrze. Przed zmianą progów porównaj rzeczywiste przerwy między sygnałami heartbeat, opóźnienie rejestru oraz skonfigurowany TTL. [Dostrajanie TTL w Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Budowanie kończy się błędem "broken anchor" {#build-fails-with-broken-anchor}

Linki Markdown w Lumen używają identyfikatorów kotwic nagłówków generowanych
na podstawie treści nagłówków. Jeśli linkujesz do `#someAnchor`, a nagłówek to
`## Some long heading`, kotwica ma postać `#some-long-heading`.

Rozwiązanie: dopasuj automatycznie wygenerowany slug. Uruchom budowanie; ostrzeżenie
wskaże rozwiązaną ścieżkę.

### Komponent React renderuje się ponownie zbyt często {#react-component-re-renders-too-often}

Najpierw odróżnij renderowanie w Reactcie od żądania sieciowego za pomocą panelu Network w przeglądarce. Netron React wyprowadza klucz cache na podstawie serwisu, metody i zserializowanych argumentów. Nowo zaalokowana tablica zawierająca te same wartości nadal może identyfikować to samo zapytanie.

Jeśli żądanie się powtarza, sprawdź klucz, ponowne montowania komponentu, `staleTime`, unieważnianie (invalidation) oraz ustawienia ponownego pobierania (refetch). Jeśli klucz i liczba żądań są stabilne, użyj profilera Reacta, aby znaleźć stan lub render rodzica, który uległ zmianie. [Opcje cache zapytań i ponownego pobierania](./frontend/netron/caching.md#cache-key)

### Błąd TypeScript "Type X is not assignable to type Y" po zmianie po stronie serwera {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Porównaj argumenty i typ zwracany wywołującego z nową deklaracją serwisu. Zaktualizuj konsumenta i jego testy zgodnie z zamierzonym kontraktem. Jeśli klienci i serwery są wdrażane osobno, wprowadź kompatybilne przejście przed wymuszeniem nowego kształtu danych. [Kontrakty serwisów](./titan/netron/services.md)

### Błąd "Maximum call stack exceeded" w middleware {#maximum-call-stack-exceeded-in-middleware}

Rekurencyjne middleware — zazwyczaj middleware wywołujące `next()`,
które ponownie wchodzi do tego samego middleware (zapomniany warunek zatrzymania, nieskończona
pętla ponowień).

Rozwiązanie: ogranicz liczbę ponowień i upewnij się, że `next()` jest wywoływane dokładnie raz na
jedno wywołanie.

### Aplikacja webowa zgłasza ChunkLoadError po wdrożeniu {#webapp-shows-chunkloaderror-after-deploy}

Stary kod HTML zapisany w cache przeglądarki użytkownika próbuje pobrać usunięte chunki JS z
poprzedniej kompilacji.

Rozwiązania (połącz oba):
1. **Utrzymuj poprzednie zahashowane chunki dostępne online między wydaniami:** przenoś zasoby
   poprzedniej kompilacji do niemutowalnej puli zasobów statycznych hosta za pomocą
   `omnitron --json fleet publish-assets` (lub `carryPreviousBuildForward` /
   `publishLocalAssets` — zobacz [Niemutowalne pule zasobów statycznych](./omnitron/releases.md#immutable-static-asset-pools))
   oraz zwracaj prawdziwy kod `404` z nagłówkiem `Cache-Control: no-store` dla brakujących zasobów zamiast
   fallbacku HTML SPA.
2. **Odzyskuj stan w czysty sposób w przeglądarce:** użyj `useUpdateMonitor` /
   `isChunkLoadError` z Prism (lub globalnego nasłuchu `error`/`unhandledrejection`), aby
   odświeżyć stronę raz na sesję, gdy aktywny pakiet zostanie zastąpiony nowszym.

### Ingress hosta utknął w stanie `recoveryPending` lub wystąpił konflikt generacji {#host-ingress-recovery-pending}

Przerwane wykonanie `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover` lub `remove` pozostawia trwały dziennik publikacji albo
inny operator podbił generację ingressa hosta przed uruchomieniem Twojego `apply`.

- Najpierw sprawdź stan: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Jeśli `recoveryPending` ma wartość true po awarii lub nieudanym przeładowaniu, jawnie
  uzgodnij dziennik za pomocą `omnitron --json infra ingress recover` przed
  ponowną próbą jakiegokolwiek wdrożenia.
- W przypadku konfliktu generacji odczytaj ponownie status, uruchom ponownie `infra ingress validate` z
  nową wartością `expectedGeneration` i zastosuj wyłącznie swój manifest właściciela
  `(project, stack, app)`. Zobacz [Publiczny ingress zarządzany przez hosta](./omnitron/infrastructure.md#host-owned-public-ingress).

### Aktualizacja backendu lub przeładowanie lokalnej bramy zablokowane po przerwaniu operacji {#backend-upgrade-recovery}

- Jeśli kandydujący backend uległ awarii po opublikowaniu certyfikatu lub zakończył działanie
  w stanie wstrzymania `unconfirmed`, sprawdź plan odzyskiwania za pomocą
  `omnitron backend installation --recovery` oraz
  `omnitron backend recover <checkpoint> --certified-candidate --check` (lub
  `omnitron backend recover --current-state --check`), a następnie zastosuj wyłącznie
  pasujący skrót przeglądu (`--review <digest>`). Zobacz
  [Przekazanie backendu](./omnitron/backend-handoff.md).
- Jeśli lokalny restart Dockera zepsuł powiązania upstream bramy, zweryfikuj je i przeładuj
  poleceniem `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Błąd Redis "ECONNREFUSED" przy starcie w trybie dev {#redis-econnrefused-on-dev-boot}

Kontener infrastruktury nie działa. Wykonaj jedną z czynności:

- `omnitron up` (automatycznie uruchamia infrastrukturę).
- `omnitron infra up` (tylko infrastruktura).
- Sprawdź `omnitron infra status` (alias `ps`).

### Zablokowana migracja bazy danych {#database-migration-locked}

Runner nie mógł uzyskać blokady migracji. Sprawdź trwające już wdrożenie i zweryfikuj status migracji dla tej samej bazy danych. W PostgreSQL widok `pg_locks` wskazuje posiadaczy blokad doradczych (advisory locks), a `pg_stat_activity` identyfikuje ich sesje. Blokady doradcze na poziomie sesji są zwalniane po zakończeniu połączenia, które je utrzymuje. `pg_advisory_unlock_all()` wpływa wyłącznie na sesję, która je wywołuje.

Pozwól aktywnej migracji zakończyć działanie lub użyj procedury odzyskiwania należącej do odpowiedniego wdrożenia. Gdy posiadacz blokady zakończy pracę, przed ponowną próbą zweryfikuj historię migracji i sumy kontrolne. [Migracje Omnitron](./omnitron/migrations.md) · [Blokady doradcze PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### Przekroczenie czasu oczekiwania sondy zdrowia ("Health probe times out") {#health-probe-times-out}

Endpoint health odpowiada dłużej niż `health.timeout`
(domyślnie 5 s).

Przyczyny:
- Sonda wykonuje rzeczywiste zapytanie do bazy danych — powinna używać buforowanego w cache
  podsumowania stanu zdrowia.
- Jeden ze wskaźników zawiesza się — uruchom `omnitron health-check <app>`, aby uzyskać
  szczegółowy raport dla każdej sondy i znaleźć wolny wskaźnik.

Rozwiązanie: wstępnie buforuj w cache wynik stanu zdrowia; ustaw limity czasu dla poszczególnych wskaźników.

### Błąd "JWT expired" tuż po zalogowaniu {#jwt-expired-but-i-just-signed-in}

Porównaj czas zegara weryfikatora z serwisem wystawiającym oraz zestaw deklaracje wygaśnięcia i początku ważności tokena ze skonfigurowaną tolerancją przesunięcia czasu (skew tolerance). Przechowuj token w zaufanych narzędziach aplikacji. Najpierw skoryguj dryft zegara, a następnie przejrzyj czas życia tokena dostępu i obsługę odświeżania. [Wydawanie i rotacja tokenów](./auth/token-issuance.md)

### Polecenie CLI nic nie zwraca {#cli-command-returns-nothing}

Użyj flagi `--json`, aby zobaczyć surowe dane wyjściowe. Większość poleceń pomija
dane wyjściowe, jeśli nie ma nic do wyświetlenia.

```bash
omnitron --json status
```

### Pull request nie przechodzi CI na niepowiązanym teście {#pull-request-fails-ci-on-unrelated-test}

Sprawdź współdzielony stan między testami. Najczęstsze przyczyny:
- Nieprzywrócone `vi.useFakeTimers()` — wycieka do kolejnego testu.
- Stan mocków w singletonach — użyj `vi.clearAllMocks()` w `beforeEach`.
- Wiersz w bazie danych pozostały po teście bez wycofania transakcji (rollback).
- Zapisy do systemu plików poza `tmp/`.

Uruchom test kończący się błędem w izolacji: `vitest run path/to/file.test.ts -t 'test name'`.

## Gdzie szukać dalej {#where-to-look-next}

Jeśli powyższe pytania nie pomogły:

| Objaw | Strona |
| ------- | ---- |
| Problem specyficzny dla modułu | Strona modułu → sekcja „Antywzorce” |
| Problem z RPC / warstwą sieciową | [Transporty Netron](./frontend/netron/transports.md) + [błędy](./frontend/netron/errors.md) |
| Problem z uwierzytelnianiem / autoryzacją | [Auth i RBAC](./omnitron/auth-rbac.md) |
| Demon nie uruchamia się | [Demon](./omnitron/daemon.md) |
| Problem z testami | [Testowanie](./testing/index.md) |
| Wolne działanie / wysokie użycie CPU | [Obserwowalność](./omnitron/observability.md) |
| Infrastruktura (Postgres/Redis) | [Infrastruktura](./omnitron/infrastructure.md) |
| Komponent renderuje się nieprawidłowo | [Komponenty Prism](./frontend/prism/components.md) |
| Chcesz zgłosić poprawkę (PR) | [Współtworzenie](./community/contributing.md) |

## Zobacz także {#see-also}

- [Porównanie](./comparison.md) — kontekst dla wyboru tego stosu technologicznego
- [Dobre praktyki](./omnitron/best-practices.md) — wzorce, które
  zapobiegają większości powyższych problemów
- [Architektura](./foundations/architecture.md) — jak łączą się poszczególne warstwy
