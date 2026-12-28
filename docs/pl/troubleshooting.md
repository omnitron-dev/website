---
sidebar_position: 4
id: "pl/troubleshooting"
slug: "/pl/docs/troubleshooting"
title: "FAQ i rozwiązywanie problemów"
description: "Najczęstsze pytania i typowe problemy w całym stosie technologicznym."
locale: "pl"
canonicalId: "troubleshooting"
canonicalSha256: "e10f8617cef223ef"
---

# FAQ i rozwiązywanie problemów {#faq-troubleshooting}

W przypadku błędu `E401`, brakujących wersji pakietów, błędów integralności pliku lockfile lub błędu minimalnego wieku wydania zacznij od [diagnostyki rejestru](./getting-started/package-registry.md#troubleshooting).

Najczęściej pojawiające się pytania i błędy. Strony poszczególnych modułów
zawierają sekcję „Antywzorce” — ta strona zbiera
zagadnienia przekrojowe.

## FAQ {#faq}

### Dlaczego dekoratory? {#why-decorators}

Titan odczytuje deklaracje serwisów, modułów i wstrzykiwania zależności z dekoratorów TypeScriptu. W przypadku opublikowanej konfiguracji włącz `experimentalDecorators` oraz `emitDecoratorMetadata` i zaimportuj `reflect-metadata` przed uruchomieniem aplikacji. Jawne tokeny identyfikują interfejsy w czasie wykonania. [Szybki start](./getting-started/quickstart.md) · [Wstrzykiwanie zależności](./titan/di/overview.md)

### Dlaczego własny kontener DI (Nexus)? {#why-a-custom-di-container-nexus}

Nexus zarządza providerami wewnątrz Titan. Token określa, co ma zostać rozwiązane, provider opisuje sposób utworzenia instancji, a zakres (scope) kontroluje czas jej życia. Pula połączeń z bazą danych może żyć przez cały czas działania aplikacji, podczas gdy kontekst żądania należy do jednego wywołania. [Deklaracje providerów](./titan/di/providers.md) · [Zakresy](./titan/di/scopes.md)

### Dlaczego MessagePack zamiast JSON w warstwie sieciowej? {#why-messagepack-over-json-for-the-wire}

Protokół binarny Netron wykorzystuje MessagePack. Obie strony muszą uzgodnić typy rozszerzeń, gdy wartość wymaga czegoś więcej niż zwykłej liczby, ciągu znaków, obiektu lub tablicy. Titan rejestruje kodeki dla takich wartości jak `Date`, `Map` i `BigInt`. Rozmiar zakodowanych danych zależy od konkretnych komunikatów. [Typy sieciowe i kody rozszerzeń](./titan/netron/serialization.md)

### Dlaczego jeden daemon, a nie sidecary dla każdej aplikacji? {#why-one-daemon-not-per-app-sidecars}

Każdy węzeł udostępnia jedną płaszczyznę sterowania dla zarejestrowanych aplikacji. CLI i Console używają Netron do odczytu statusu i zlecania operacji cyklu życia. Przy wykonaniu rezydentnym proces nadrzędny (owner) utrzymuje procesy aplikacji, a guardian nadzoruje backend. Pozwala to na podmianę backendu z zachowaniem działających aplikacji. [Ilustrowana architektura węzła](./omnitron/architecture.md) · [Podmiana backendu](./omnitron/backend-handoff.md)

### Dlaczego monorepo? {#why-monorepo}

Przestrzeń robocza (workspace) pozwala opiekunom zmieniać kontrakt serwisu, jego klienta oraz testy w jednym miejscu. Aplikacje w osobnych repozytoriach mogą publikować współdzielone typy jako pakiet. Niezależnie od układu potrzebny jest plan kompatybilności, gdy klient i serwer są wdrażane niezależnie. [Układ przestrzeni roboczej](./foundations/monorepo.md)

### Czy Titan jest gotowy na produkcję? {#is-titan-production-ready}

Zweryfikuj ścieżki, od których zależy Twoja aplikacja. Przetestuj uruchamianie, kontrolowane zamykanie (graceful shutdown), awarie zależności, migracje i odzyskiwanie sprawności pod reprezentatywnym obciążeniem. Przewodnik gotowości produkcyjnej zawiera listę kontrolną, a strona kompatybilności wskazuje obsługiwane środowiska uruchomieniowe. [Gotowość produkcyjna](./deployment/production-readiness.md) · [Kompatybilność](./reference/compatibility.md)

### Dlaczego nie ma modułu X? {#why-isnt-there-x-module}

[Mapa modułów](./titan/modules/module-map.mdx) wymienia opublikowane integracje oraz ich zakres odpowiedzialności. Jeśli potrzebujesz funkcji specyficznej dla aplikacji, zadeklaruj jej providery, zależności i cykl życia jako moduł Titan. [Tworzenie modułu](./titan/modules-system/authoring-modules.md)

### Czy mogę używać Bun lub Deno? {#can-i-use-bun-or-deno}

Daemon Omnitron działa na Node.js. Część pakietów bibliotecznych testuje również wybrane API w Bun i Deno. Sprawdź parę pakiet–środowisko uruchomieniowe, którą importuje Twoja aplikacja. [Pokrycie międzyśrodowiskowe](./testing/cross-runtime.md) · [Kompatybilność](./reference/compatibility.md)

### Jak działa cennik i licencjonowanie? {#how-does-pricing--licensing-work}

Publiczne repozytorium Omnitron jest udostępniane na licencji MIT. Licencja określa warunki korzystania z kodu i jego dystrybucji. Hosting, domeny oraz wszelkie zewnętrzne usługi, które włączysz, stanowią osobne koszty. [Licencja](https://github.com/omnitron-dev/omni/blob/v0.4.42/LICENSE)

### Kiedy NIE używać tego stosu? {#when-should-i-not-use-this-stack}

Wybieraj tylko te pakiety, których potrzebuje Twój projekt. Lumen może opublikować statyczną witrynę na zwykłym hostingu WWW. Xec może niezależnie uruchomić pojedynczą automatyzację. Przeglądarka może wywoływać Netron przez `netron-browser` bez Reacta. Nadzorca (supervisor) ma sens wtedy, gdy potrzebujesz trwałej płaszczyzny sterowania dla procesów i infrastruktury. [Przypadki użycia Lumen](./lumen/use-cases.md) · [Szablony startowe projektów](./omnitron/projects.md#choose-a-project) · [Kompatybilność](./reference/compatibility.md)

## Rozwiązywanie problemów {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Kontener nie znalazł dostawcy (providera) dla tokenu `X`. Przyczyny:

| Przyczyna | Rozwiązanie |
| --------- | ----------- |
| Moduł nie został zaimportowany | Dodaj go do `imports: [...]` w module nadrzędnym |
| Brak dostawcy | Dodaj `{provide: TOKEN, useClass: ...}` do `providers: [...]` |
| Zależność cykliczna | Przeanalizuj ścieżkę zależności i wydziel wspólnego dostawcę lub wprowadź jawną granicę |
| Zainstalowane dwie wersje `@omnitron-dev/titan` | `pnpm why @omnitron-dev/titan` — powinno zgłosić jedną rozwiązaną wersję |
| Błędne odwołanie do modułu (np. importowanie aplikacji `Foo`, gdy serwis znajduje się w `Bar`) | Użyj `app.resolve(TOKEN)` do introspekcji, a następnie prześledź deklaracje |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Ten błąd pojawia się podczas uruchamiania aplikacji w trybie module-worker w Omnitronie:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Przyczyna: aplikacja przypięła inną wersję `@omnitron-dev/titan` niż demon **lub** w przestrzeni roboczej istnieją równoległe katalogi `node_modules`, które są rozwiązywane inaczej.

Rozwiązanie: uruchom `pnpm dedupe`, a następnie `pnpm why @omnitron-dev/titan` — polecenie musi zwrócić jedną rozwiązaną wersję. Jeśli tak nie jest, ujednolić zakresy zależności równorzędnych (peer dependencies) między pakietami.

### Aplikacja się uruchamia, ale pierwsze żądanie się zawiesza {#app-boots-but-first-request-hangs}

Prawdopodobnie ciężki serwis nie został jeszcze zainicjalizowany. Załaduj go zachłannie (eager-loading) w `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Zobacz [Dobre praktyki / Zachłanne ładowanie ciężkich serwisów](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher uruchamia się bez przerwy w trybie dev {#watcher-fires-constantly-in-dev}

Najpierw zidentyfikuj watchera. Aplikacje typu bootstrap korzystają z grafu importów narzędzia esbuild; aplikacje oparte na poleceniach używają watchera systemu plików. Pliki testowe, zależności i katalogi z wygenerowanymi wynikami są domyślnie ignorowane przez watchera systemu plików, w tym `node_modules`, `dist`, `.turbo`, `coverage` i `.next`.

Dodatkowe ignorowane wpisy to **segmenty ścieżek**, a nie wyrażenia glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Nie używaj `**/dist/**`: nie jest to pasujący segment. Sprawdź zmienioną ścieżkę w logu i usuń nadmiarowego watchera zamiast obserwować wygenerowane wyniki z zewnętrznych pakietów aplikacji bootstrap. Zobacz [praca ze współdzieloną przestrzenią roboczą](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pakiet źródłowy w przestrzeni roboczej kończy się błędem podczas odczytu definicji bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jeśli pakiet eksportujący kod źródłowy importuje sąsiedni moduł `.js`, który istnieje wyłącznie jako plik TypeScript, zwykłe ładowanie w środowisku Node nie wystarcza. Czytnik definicji musi skompilować taki graf przestrzeni roboczej z taką samą polityką jak bundler aplikacji. Dekoratory oraz właściwości parametrów (parameter properties) również wymagają kompilacji; sama zmiana rozszerzenia w imporcie nie spełnia tego kontraktu.

Sprawdź zarówno aktywnego właściciela (ownera), jak i backend poleceniem `omnitron backend status`. Przekazanie backendu (handoff) zachowuje kod załadowany przez właściciela. Przed uruchomieniem obciążeń zweryfikuj ścieżkę źródeł deweloperskich względem dokładnego środowiska uruchomieniowego właściciela; każdą wymaganą wymianę właściciela przeprowadzaj zgodnie z konkretnym planem wstrzymania i wycofania zmian (rollback). Nie kopiuj plików JavaScript do katalogów źródłowych ani nie podmieniaj na stałe wydania, deklarując jednocześnie, że obserwowanie źródeł przez backend jest włączone.

### "Daemon already running" {#daemon-already-running}

Uruchom `omnitron backend status` oraz `omnitron status`, aby zidentyfikować obsługujący backend, jego właściciela oraz działające aplikacje. Sam identyfikator procesu nie pozwala ustalić własności po restarcie. W przypadku przerwanej aktualizacji środowiska uruchomieniowego sprawdź zapisany plan poleceniem `omnitron runtime update status`; jego potwierdzenie (receipt) wskazuje obsługiwaną akcję naprawczą. [Cykl życia demona](./omnitron/daemon.md) · [Aktualizacje środowiska uruchomieniowego](./omnitron/cli.md#local-runtime-updates)

### Niestabilność sygnału heartbeat / discovery (flapping) {#heartbeat--discovery-flapping}

Zidentyfikuj warstwę, która zgłosiła utratę połączenia. Polecenie `omnitron node check` testuje połączenie z zarejestrowanym węzłem. Aplikacja korzystająca z Titan Discovery utrzymuje własny heartbeat oraz TTL w swoim rejestrze. Porównaj rzeczywiste przerwy między sygnałami heartbeat, opóźnienie rejestru oraz skonfigurowany czas TTL przed zmianą progów. [Strojenie TTL w Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Budowanie kończy się błędem "broken anchor" {#build-fails-with-broken-anchor}

Linki Markdown w Lumenie używają identyfikatorów kotwic (anchor ID) generowanych na podstawie nagłówków. Jeśli linkujesz do `#someAnchor`, a nagłówek ma postać `## Some long heading`, poprawna kotwica to `#some-long-heading`.

Rozwiązanie: dopasuj kotwicę do automatycznie wygenerowanego sluga. Uruchom budowanie; ostrzeżenie wskaże rozwiązaną ścieżkę.

### Komponent Reacta przerysowuje się zbyt często {#react-component-re-renders-too-often}

Najpierw odróżnij renderowanie w Reactcie od żądania sieciowego za pomocą panelu Sieć (Network) w przeglądarce. Netron React wyznacza klucz pamięci podręcznej na podstawie serwisu, metody oraz zserializowanych argumentów. Nowo zaalokowana tablica zawierająca te same wartości nadal może identyfikować to samo zapytanie.

Jeśli żądanie się powtarza, sprawdź klucz, ponowne montowania komponentu, `staleTime`, unieważnianie (invalidation) oraz ustawienia ponownego pobierania (refetch). Jeśli klucz i liczba żądań są stabilne, użyj profilera Reacta, aby znaleźć stan lub renderowanie rodzica, które uległo zmianie. [Pamięć podręczna zapytań i opcje ponownego pobierania](./frontend/netron/caching.md#cache-key)

### Błąd TypeScript "Type X is not assignable to type Y" po zmianie po stronie serwera {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Porównaj argumenty po stronie wywołującego oraz typ zwracany z nową deklaracją serwisu. Zaktualizuj konsumenta i jego testy zgodnie z docelowym kontraktem. Jeśli klienci i serwery są wdrażane osobno, wprowadź kompatybilny okres przejściowy, zanim zaczniesz wymagać nowego kształtu danych. [Kontrakty serwisów](./titan/netron/services.md)

### "Maximum call stack exceeded" w middleware {#maximum-call-stack-exceeded-in-middleware}

Rekurencyjne middleware — zazwyczaj middleware wywołujące `next()`, które ponownie wchodzi w to samo middleware (zapomniany warunek zabezpieczający, nieskończona pętla ponowień).

Rozwiązanie: ogranicz liczbę ponowień i upewnij się, że `next()` jest wywoływane dokładnie raz na wywołanie.

### Aplikacja webowa wyświetla ChunkLoadError po wdrożeniu {#webapp-shows-chunkloaderror-after-deploy}

Stary kod HTML zapisany w pamięci podręcznej przeglądarki użytkownika próbuje pobrać usunięte fragmenty (chunki) JS z poprzedniego buildu.

Rozwiązania (połącz oba):
1. **Utrzymuj poprzednie hashowane chunki dostępne online między wydaniami:** przenoś zasoby z poprzedniego buildu do niezmiennej puli zasobów statycznych hosta za pomocą `omnitron --json fleet publish-assets` (lub `carryPreviousBuildForward` / `publishLocalAssets` — zobacz [Niezmienne pule zasobów statycznych](./omnitron/releases.md#immutable-static-asset-pools)) i zwracaj rzeczywisty kod `404` z nagłówkiem `Cache-Control: no-store` dla brakujących zasobów zamiast fallbacku HTML dla SPA.
2. **Odzyskaj stan płynnie w przeglądarce:** użyj `useUpdateMonitor` / `isChunkLoadError` z Prism (lub globalnego nasłuchu zdarzeń `error`/`unhandledrejection`), aby przeładować stronę raz na sesję, gdy aktywny pakiet (bundle) zostanie zastąpiony.

### Ingress hosta utknął w `recoveryPending` lub wystąpił konflikt generacji {#host-ingress-recovery-pending}

Przerwane polecenie `omnitron infra ingress apply`, `remove` lub `takeover` pozostawia trwały dziennik publikacji albo inny operator podniósł generację ingressu hosta przed uruchomieniem Twojego polecenia apply.

- Najpierw sprawdź stan: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Jeśli po awarii lub nieudanym przeładowaniu `recoveryPending` ma wartość true, jawnie uzgodnij dziennik poleceniem `omnitron --json infra ingress recover` przed ponowieniem jakiegokolwiek wdrożenia.
- W przypadku konfliktu generacji odczytaj ponownie status, uruchom ponownie `infra ingress validate` z nową wartością `expectedGeneration` i zastosuj wyłącznie swój manifest właściciela `(project, stack, app)`. Zobacz [Publiczny ingress zarządzany przez hosta](./omnitron/infrastructure.md#host-owned-public-ingress).

### Aktualizacja backendu lub przeładowanie lokalnej bramy zablokowane po przerwaniu {#backend-upgrade-recovery}

- Jeśli kandydujący backend uległ awarii po opublikowaniu swojego certyfikatu lub zakończył działanie w stanie wstrzymania `unconfirmed`, sprawdź plan odzyskiwania za pomocą `omnitron backend installation --recovery` oraz `omnitron backend recover <checkpoint> --certified-candidate --check` (lub `omnitron backend recover --current-state --check`), a następnie zastosuj wyłącznie pasujący skrót przeglądu (`--review <digest>`). Zobacz [Przekazanie backendu](./omnitron/backend-handoff.md).
- Jeśli lokalny restart Dockera przerwał połączenia upstream bramy, zweryfikuj je i przeładuj poleceniem `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Błąd Redis "ECONNREFUSED" podczas uruchamiania w trybie dev {#redis-econnrefused-on-dev-boot}

Kontener infrastruktury nie jest uruchomiony. Możesz:

- `omnitron up` (automatycznie uruchamia infrastrukturę).
- `omnitron infra up` (tylko infrastruktura).
- Sprawdzić `omnitron infra status` (alias `ps`).

### Zablokowana migracja bazy danych {#database-migration-locked}

Mechanizm uruchamiający (runner) nie mógł uzyskać blokady migracji. Sprawdź trwające już wdrożenie oraz stan migracji dla tej samej bazy danych. W PostgreSQL widok `pg_locks` identyfikuje właścicieli blokad doradczych (advisory locks), a `pg_stat_activity` wskazuje ich sesje. Blokady doradcze na poziomie sesji są zwalniane w momencie zakończenia połączenia, które je utrzymuje. Funkcja `pg_advisory_unlock_all()` dotyczy wyłącznie sesji, która ją wywołuje.

Pozwól aktywnej migracji się zakończyć lub użyj procedury odzyskiwania wdrożenia będącego właścicielem blokady. Po zakończeniu pracy przez właściciela blokady zweryfikuj historię migracji i sumy kontrolne przed ponowieniem próby. [Migracje w Omnitronie](./omnitron/migrations.md) · [Blokady doradcze w PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Endpoint sprawdzający kondycję (health) odpowiada dłużej niż `health.timeout` (domyślnie 5 s).

Przyczyny:
- Sonda wykonuje rzeczywiste zapytanie do bazy danych — powinna korzystać z podsumowania kondycji zapisanego w pamięci podręcznej.
- Jeden ze wskaźników się zawiesza — uruchom `omnitron health-check <app>`, aby uzyskać szczegółowy raport dla każdej sondy i znaleźć powolny wskaźnik.

Rozwiązanie: zapisuj wcześniej wynik kondycji w pamięci podręcznej; ustaw limity czasu dla poszczególnych wskaźników.

### "JWT expired", mimo że dopiero się zalogowano {#jwt-expired-but-i-just-signed-in}

Porównaj czas zegara weryfikatora z czasem serwisu wystawiającego oraz zestaw pola wygaśnięcia i początku ważności tokenu ze skonfigurowaną tolerancją przesunięcia czasu (skew tolerance). Przechowuj token w zaufanych narzędziach aplikacji. Najpierw skoryguj rozjazd zegarów, a następnie sprawdź czas życia tokenu dostępowego oraz obsługę odświeżania. [Wystawianie i rotacja tokenów](./auth/token-issuance.md)

### Polecenie CLI nic nie zwraca {#cli-command-returns-nothing}

Użyj `--json`, aby zobaczyć surowe dane wyjściowe. Większość poleceń pomija wyjście, jeśli nie ma nic do wyświetlenia.

```bash
omnitron --json status
```

### Pull request nie przechodzi CI z powodu niepowiązanego testu {#pull-request-fails-ci-on-unrelated-test}

Sprawdź, czy testy nie współdzielą stanu. Częste przyczyny:
- Nieprzywrócone `vi.useFakeTimers()` — przenika do kolejnego testu.
- Stan zamockowanego singletonu — użyj `vi.clearAllMocks()` w `beforeEach`.
- Wiersz w bazie danych pozostały po teście bez wycofywania transakcji (rollback).
- Zapisy w systemie plików poza katalogiem `tmp/`.

Uruchom nieudany test w izolacji: `vitest run path/to/file.test.ts -t 'test name'`.

## Gdzie szukać dalej {#where-to-look-next}

Jeśli powyższe punkty nie pomogły:

| Objaw | Strona |
| ----- | ------ |
| Problem specyficzny dla modułu | Strona modułu → sekcja „Antywzorce” (Anti-patterns) |
| Problem z RPC / warstwą przesyłową | [Transporty w Netronie](./frontend/netron/transports.md) + [błędy](./frontend/netron/errors.md) |
| Problem z uwierzytelnianiem / autoryzacją | [Uwierzytelnianie i RBAC](./omnitron/auth-rbac.md) |
| Demon nie uruchamia się | [Demon](./omnitron/daemon.md) |
| Problem z testami | [Testowanie](./testing/index.md) |
| Spowolnienie / wysokie użycie CPU | [Obserwowalność](./omnitron/observability.md) |
| Infrastruktura (Postgres/Redis) | [Infrastruktura](./omnitron/infrastructure.md) |
| Komponent renderuje się niepoprawnie | [Komponenty Prism](./frontend/prism/components.md) |
| Chcesz dodać poprawkę (kontrybucja) | [Współtworzenie](./community/contributing.md) |

## Zobacz też {#see-also}

- [Porównanie](./comparison.md) — kontekst dotyczący wyboru tego stosu technologicznego
- [Dobre praktyki](./omnitron/best-practices.md) — wzorce zapobiegające większości powyższych problemów
- [Architektura](./foundations/architecture.md) — jak łączą się poszczególne warstwy
