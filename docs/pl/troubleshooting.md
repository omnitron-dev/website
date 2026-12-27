---
sidebar_position: 4
id: "pl/troubleshooting"
slug: "/pl/docs/troubleshooting"
title: "FAQ i rozwiązywanie problemów"
description: "Najczęstsze pytania i typowe trudności w całym stosie technologicznym."
locale: "pl"
canonicalId: "troubleshooting"
canonicalSha256: "fcb1599f71089c66"
---

# FAQ i rozwiązywanie problemów {#faq-troubleshooting}

W przypadku błędu `E401`, brakujących wersji pakietów, problemów z integralnością pliku lockfile lub błędu minimalnego wieku wydania zacznij od [diagnostyki rejestru](./getting-started/package-registry.md#troubleshooting).

Najczęściej pojawiające się pytania i błędy. Strony poszczególnych modułów
zawierają własne sekcje „Antywzorce” — ta strona gromadzi
zagadnienia przekrojowe.

## FAQ {#faq}

### Dlaczego dekoratory? {#why-decorators}

Titan odczytuje deklaracje serwisów, modułów i wstrzykiwań z dekoratorów TypeScriptu. W publikowanej konfiguracji włącz `experimentalDecorators` oraz `emitDecoratorMetadata` i zaimportuj `reflect-metadata` przed uruchomieniem aplikacji. Jawne tokeny identyfikują interfejsy w czasie wykonywania. [Szybki start](./getting-started/quickstart.md) · [Wstrzykiwanie zależności](./titan/di/overview.md)

### Dlaczego własny kontener DI (Nexus)? {#why-a-custom-di-container-nexus}

Nexus zarządza dostawcami (providerami) wewnątrz Titan. Token określa, co ma zostać rozwiązane, dostawca opisuje sposób konstruowania instancji, a zakres (scope) kontroluje czas jej życia. Pula połączeń z bazą danych może żyć przez cały czas działania aplikacji, podczas gdy kontekst żądania należy do pojedynczego wywołania. [Deklaracje dostawców](./titan/di/providers.md) · [Zakresy](./titan/di/scopes.md)

### Dlaczego MessagePack zamiast JSON-a w warstwie sieciowej? {#why-messagepack-over-json-for-the-wire}

Binarny protokół Netron wykorzystuje format MessagePack. Obie strony muszą uzgodnić typy rozszerzeń, gdy wartość wykracza poza zwykłą liczbę, łańcuch znaków, obiekt lub tablicę. Titan rejestruje kodeki dla takich typów jak `Date`, `Map` czy `BigInt`. Rozmiar zakodowanych danych zależy od samych komunikatów. [Typy przesyłowe i kody rozszerzeń](./titan/netron/serialization.md)

### Dlaczego jeden demon, a nie sidecary dla każdej aplikacji? {#why-one-daemon-not-per-app-sidecars}

Każdy węzeł udostępnia jedną płaszczyznę sterowania dla zarejestrowanych aplikacji. Narzędzie CLI i Console używają Netron do odczytu statusu oraz zlecania operacji cyklu życia. W trybie rezydentnym właściciel (owner) utrzymuje procesy aplikacji, a nadzorca (guardian) monitoruje backend. Pozwala to na podmianę backendu bez przerywania działania uruchomionych aplikacji. [Ilustrowana architektura węzła](./omnitron/architecture.md) · [Podmiana backendu](./omnitron/backend-handoff.md)

### Dlaczego monorepo? {#why-monorepo}

Obszar roboczy (workspace) pozwala opiekunom projektu wspólnie zmieniać kontrakt serwisu, jego klienta i odpowiadające im testy. Aplikacje w osobnych repozytoriach mogą publikować współdzielone typy jako pakiet. Niezależnie od przyjętego układu, przy osobnym wdrażaniu klienta i serwera nadal potrzebny jest plan zgodności. [Struktura obszaru roboczego](./foundations/monorepo.md)

### Czy Titan jest gotowy na produkcję? {#is-titan-production-ready}

Zweryfikuj ścieżki, od których zależy Twoja aplikacja. Przetestuj uruchamianie, kontrolowane zamykanie (graceful shutdown), awarie zależności, migracje i odzyskiwanie sprawności pod reprezentatywnym obciążeniem. Przewodnik gotowości zawiera listę kontrolną, a strona zgodności określa obsługiwane środowiska uruchomieniowe. [Gotowość produkcyjna](./deployment/production-readiness.md) · [Zgodność](./reference/compatibility.md)

### Dlaczego nie ma modułu X? {#why-isnt-there-x-module}

[Mapa modułów](./titan/modules/module-map.mdx) zawiera listę opublikowanych integracji oraz ich zakres odpowiedzialności. Jeśli potrzebujesz funkcjonalności specyficznej dla aplikacji, zadeklaruj jej dostawców, zależności i cykl życia jako moduł Titan. [Tworzenie modułu](./titan/modules-system/authoring-modules.md)

### Czy mogę używać Bun lub Deno? {#can-i-use-bun-or-deno}

Demon Omnitron działa w środowisku Node.js. Niektóre pakiety biblioteczne testują również wybrane API w Bun i Deno. Sprawdź parę pakiet–środowisko uruchomieniowe, z której korzysta Twoja aplikacja. [Pokrycie międzyśrodowiskowe](./testing/cross-runtime.md) · [Zgodność](./reference/compatibility.md)

### Jak wygląda cennik i licencjonowanie? {#how-does-pricing--licensing-work}

Publiczne repozytorium Omnitron jest udostępniane na licencji MIT. Licencja ta określa zasady korzystania z kodu i jego dystrybucji. Hosting, domeny oraz wszelkie włączone usługi zewnętrzne stanowią osobne koszty. [Licencja](https://github.com/omnitron-dev/omni/blob/v0.4.39/LICENSE)

### Kiedy NIE warto używać tego stosu? {#when-should-i-not-use-this-stack}

Wybierz tylko te pakiety, których potrzebuje Twój projekt. Lumen może opublikować statyczną witrynę na zwykłym hostingu WWW. Xec może uruchamiać pojedyncze zadania automatyzacji niezależnie. Przeglądarka może wywoływać Netron za pomocą `netron-browser` bez Reacta. Nadzorca (supervisor) jest potrzebny wtedy, gdy oczekujesz trwałej płaszczyzny sterowania dla procesów i infrastruktury. [Przypadki użycia Lumen](./lumen/use-cases.md) · [Szablony startowe projektów](./omnitron/projects.md#choose-a-project) · [Zgodność](./reference/compatibility.md)

## Rozwiązywanie problemów {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Kontener nie mógł znaleźć dostawcy dla tokena `X`. Przyczyny:

| Przyczyna | Rozwiązanie |
| ----- | --- |
| Moduł nie został zaimportowany | Dodaj go do `imports: [...]` modułu nadrzędnego |
| Brak dostawcy | Dodaj `{provide: TOKEN, useClass: ...}` do `providers: [...]` |
| Zależność cykliczna | Przeanalizuj ścieżkę zależności i wydziel wspólnego dostawcę lub wprowadź jawną granicę |
| Zainstalowane dwie wersje `@omnitron-dev/titan` | `pnpm why @omnitron-dev/titan` — powinno zwrócić jedną rozwiązaną wersję |
| Błędne odwołanie do modułu (np. importowanie aplikacji `Foo`, gdy usługa znajduje się w `Bar`) | Użyj `app.resolve(TOKEN)` do inspekcji, a następnie prześledź deklaracje |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Ten błąd pojawia się podczas uruchamiania aplikacji w trybie
module-worker platformy Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Przyczyna: aplikacja przypięła inną wersję `@omnitron-dev/titan`
niż daemon **lub** przestrzeń robocza ma równoległe
katalogi `node_modules`, które rozwiązują zależności w różny sposób.

Rozwiązanie: uruchom `pnpm dedupe`, a następnie `pnpm why @omnitron-dev/titan` — polecenie musi
zwrócić jedną rozwiązaną wersję. Jeśli tak nie jest, ujednolić zakresy
zależności równorzędnych (peer dependencies) pomiędzy pakietami.

### Aplikacja uruchamia się, ale pierwsze żądanie zawiesza się {#app-boots-but-first-request-hangs}

Prawdopodobnie ciężka usługa nie została jeszcze zainicjalizowana. Zastosuj wczesne ładowanie (eager-loading)
w `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Zobacz [Dobre praktyki / Wczesne ładowanie ciężkich usług](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher uruchamia się bez przerwy w trybie dev {#watcher-fires-constantly-in-dev}

Najpierw zidentyfikuj watcher. Aplikacje oparte na bootstrapie korzystają z grafu importów narzędzia esbuild;
aplikacje oparte na poleceniach używają watchera systemu plików. Pliki testowe, zależności
oraz generowane katalogi wyjściowe są domyślnie ignorowane przez watcher systemu plików,
w tym `node_modules`, `dist`, `.turbo`, `coverage` oraz `.next`.

Dodatkowe reguły ignorowania to **segmenty ścieżki**, a nie wyrażenia glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Nie używaj `**/dist/**`: nie jest to pasujący segment. Sprawdź zmienioną ścieżkę
w logu i usuń nadmiarowy watcher, zamiast obserwować wygenerowane pliki wyjściowe
zewnętrznych pakietów aplikacji bootstrapowej. Zobacz
[praca ze współdzieloną przestrzenią roboczą](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Pakiet źródłowy w przestrzeni roboczej kończy się błędem podczas odczytu definicji bootstrapu {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Jeśli pakiet eksportujący kod źródłowy importuje sąsiedni moduł `.js`, który istnieje wyłącznie jako
TypeScript, zwykłe ładowanie przez Node nie wystarczy. Czytnik definicji musi
skompilować ten graf przestrzeni roboczej z tą samą polityką, jakiej używa bundler aplikacji.
Dekoratory oraz właściwości parametrów (parameter properties) również wymagają kompilacji; sama zmiana
rozszerzenia w imporcie nie spełnia tego kontraktu.

Sprawdź aktywnego właściciela (owner) oraz backend za pomocą `omnitron backend status`.
Przekazanie backendu zachowuje kod załadowany przez właściciela. Zweryfikuj deweloperską
ścieżkę źródłową względem dokładnego środowiska uruchomieniowego właściciela przed uruchomieniem obciążeń; każdą
wymaganą podmianę właściciela zabezpiecz konkretnym planem wstrzymania i wycofania zmian (rollback). Nie
kopiuj plików JavaScript do katalogów źródłowych ani nie podmieniaj wydania na sztywną wersję,
twierdząc jednocześnie, że obserwowanie źródeł backendu jest włączone.

### "Daemon already running" {#daemon-already-running}

Uruchom `omnitron backend status` oraz `omnitron status`, aby zidentyfikować obsługujący backend, jego właściciela oraz działające aplikacje. Sam identyfikator procesu nie pozwala ustalić własności po restarcie. W przypadku przerwanej aktualizacji środowiska uruchomieniowego sprawdź zapisany plan za pomocą `omnitron runtime update status`; jego potwierdzenie wskazuje wspieraną akcję odzyskiwania. [Cykl życia daemona](./omnitron/daemon.md) · [Aktualizacje środowiska uruchomieniowego](./omnitron/cli.md#local-runtime-updates)

### Niestabilność heartbeat / discovery (flapping) {#heartbeat--discovery-flapping}

Zidentyfikuj warstwę, która zgłosiła utratę połączenia. `omnitron node check` testuje połączenie zarejestrowanego węzła. Aplikacja korzystająca z Titan Discovery utrzymuje własny heartbeat oraz TTL w swoim rejestrze. Porównaj rzeczywiste odstępy między sygnałami heartbeat, opóźnienia rejestru oraz skonfigurowany TTL przed zmianą progów. [Strojenie TTL dla Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Budowanie kończy się błędem „broken anchor” {#build-fails-with-broken-anchor}

Linki Markdown w Lumen używają identyfikatorów kotwic (anchor IDs) wygenerowanych
na podstawie nagłówków. Jeśli linkujesz do `#someAnchor`, ale nagłówek brzmi
`## Some long heading`, właściwa kotwica to `#some-long-heading`.

Rozwiązanie: dopasuj kotwicę do automatycznie wygenerowanego sluga. Uruchom budowanie; ostrzeżenie
wskaże rozwiązaną ścieżkę.

### Komponent React renderuje się zbyt często {#react-component-re-renders-too-often}

Najpierw odróżnij ponowne renderowanie Reacta od żądania sieciowego za pomocą panelu Network w przeglądarce. Netron React wyprowadza klucz pamięci podręcznej (cache key) na podstawie usługi, metody oraz zserializowanych argumentów. Nowo zaalokowana tablica zawierająca te same wartości nadal może identyfikować to samo zapytanie.

Jeśli żądanie się powtarza, sprawdź klucz, ponowne montowanie komponentu (remount), `staleTime`, unieważnianie (invalidation) oraz ustawienia ponownego pobierania (refetch). Jeśli klucz oraz liczba żądań są stabilne, użyj profilera Reacta, aby znaleźć stan lub render rodzica, który uległ zmianie. [Pamięć podręczna zapytań i opcje ponownego pobierania](./frontend/netron/caching.md#cache-key)

### Błąd TypeScript "Type X is not assignable to type Y" po zmianie na serwerze {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Porównaj argumenty wywołującego oraz typ zwracany z nową deklaracją usługi. Zaktualizuj konsumenta i jego testy zgodnie z docelowym kontraktem. Jeśli klienci i serwery są wdrażane niezależnie, wprowadź kompatybilny etap przejściowy przed wymuszeniem nowego kształtu danych. [Kontrakty usług](./titan/netron/services.md)

### "Maximum call stack exceeded" w middleware {#maximum-call-stack-exceeded-in-middleware}

Rekurencyjne middleware — zazwyczaj middleware wywołujące `next()`,
które ponownie wchodzi do tego samego middleware (pominięty warunek ochronny, nieskończone
ponawianie).

Rozwiązanie: ogranicz liczbę ponowień i upewnij się, że `next()` jest wywoływane dokładnie raz na
jedno uruchomienie.

### Aplikacja webowa wyświetla błąd ChunkLoadError po wdrożeniu {#webapp-shows-chunkloaderror-after-deploy}

Stary kod HTML zapisany w pamięci podręcznej przeglądarki użytkownika próbuje pobrać usunięte paczki (chunks) JS.

Rozwiązanie: przechwyć `ChunkLoadError` w powłoce aplikacji (np. globalny
nasłuchiwacz `error`/`unhandledrejection` lub React error boundary)
i przeładuj stronę raz na sesję, aby przeglądarka pobrała
nowy plik HTML oraz manifest paczek.

### Redis "ECONNREFUSED" podczas uruchamiania w trybie dev {#redis-econnrefused-on-dev-boot}

Kontener infrastruktury nie działa. Wykonaj jedną z poniższych czynności:

- `omnitron up` (automatycznie uruchamia infrastrukturę).
- `omnitron infra up` (tylko infrastruktura).
- Sprawdź `omnitron infra status` (alias `ps`).

### Zablokowana migracja bazy danych {#database-migration-locked}

Narzędzie uruchamiające nie mogło uzyskać blokady migracji. Sprawdź trwające już wdrożenie oraz status migracji dla tej samej bazy danych. W PostgreSQL widok `pg_locks` identyfikuje posiadaczy blokad doradczych (advisory locks), a `pg_stat_activity` wskazuje ich sesje. Blokady doradcze na poziomie sesji są zwalniane po zakończeniu połączenia, które je utrzymuje. Funkcja `pg_advisory_unlock_all()` działa wyłącznie na sesję, która ją wywołuje.

Pozwól aktywnej migracji zakończyć działanie lub użyj procedury odzyskiwania właściwej dla wdrożenia będącego właścicielem blokady. Po zakończeniu pracy przez posiadacza blokady zweryfikuj historię migracji oraz sumy kontrolne przed ponowną próbą. [Migracje Omnitron](./omnitron/migrations.md) · [Blokady doradcze w PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Endpoint kontroli stanu (health endpoint) odpowiada dłużej niż `health.timeout`
(domyślnie 5 s).

Przyczyny:
- Sonda wykonuje rzeczywiste zapytanie do bazy danych — powinna korzystać z buforowanego
  podsumowania stanu.
- Jeden ze wskaźników zawiesza się — uruchom `omnitron health-check <app>`, aby uzyskać
  szczegółowy raport dla poszczególnych sond i zidentyfikować wolny wskaźnik.

Rozwiązanie: wstępnie buforuj wynik kontroli stanu; ustaw limity czasu (timeouts) dla poszczególnych wskaźników.

### "JWT expired" tuż po zalogowaniu {#jwt-expired-but-i-just-signed-in}

Porównaj czas systemowy weryfikatora z usługą wystawiającą token oraz zestaw pola wygaśnięcia i początku ważności tokena ze skonfigurowaną tolerancją rozbieżności zegarów (skew tolerance). Przechowuj token w zaufanych narzędziach aplikacji. Najpierw skoryguj rozjazd zegarów, a następnie sprawdź czas życia tokena dostępowego oraz obsługę odświeżania. [Wydawanie i rotacja tokenów](./auth/token-issuance.md)

### Polecenie CLI nic nie zwraca {#cli-command-returns-nothing}

Użyj flagi `--json`, aby zobaczyć surowe dane wyjściowe. Większość poleceń pomija
wyjście, jeśli nie ma nic do wyświetlenia.

```bash
omnitron --json status
```

### Pull request nie przechodzi CI z powodu niepowiązanego testu {#pull-request-fails-ci-on-unrelated-test}

Sprawdź, czy pomiędzy testami nie jest współdzielony stan. Najczęstsze przyczyny:
- Nieprzywrócone `vi.useFakeTimers()` — wycieka do kolejnego testu.
- Stan zamockowanego singletona — użyj `vi.clearAllMocks()` w `beforeEach`.
- Wiersz w bazie danych pozostały po teście bez wycofania transakcji (rollback).
- Zapisy do systemu plików poza katalogiem `tmp/`.

Uruchom test kończący się błędem w izolacji: `vitest run path/to/file.test.ts -t 'test name'`.

## Gdzie szukać dalej {#where-to-look-next}

Jeśli powyższe odpowiedzi nie pomogły:

| Objaw | Strona |
| ------- | ---- |
| Problem specyficzny dla modułu | Strona modułu → sekcja „Antywzorce” |
| Problem z RPC / warstwą sieciową | [Transporty Netron](./frontend/netron/transports.md) + [błędy](./frontend/netron/errors.md) |
| Problem z uwierzytelnianiem | [Uwierzytelnianie i RBAC](./omnitron/auth-rbac.md) |
| Daemon nie chce się uruchomić | [Daemon](./omnitron/daemon.md) |
| Problem z testami | [Testowanie](./testing/index.md) |
| Powolne działanie / wysokie użycie CPU | [Obserwowalność](./omnitron/observability.md) |
| Infrastruktura (Postgres/Redis) | [Infrastruktura](./omnitron/infrastructure.md) |
| Komponent renderuje się nieprawidłowo | [Komponenty Prism](./frontend/prism/components.md) |
| Chcesz przesłać poprawkę | [Współpraca](./community/contributing.md) |

## Zobacz też {#see-also}

- [Porównanie](./comparison.md) — kontekst i uzasadnienie wyboru tego stosu
- [Dobre praktyki](./omnitron/best-practices.md) — wzorce pozwalające
  uniknąć większości powyższych problemów
- [Architektura](./foundations/architecture.md) — jak łączą się poszczególne warstwy
