---
sidebar_position: 1
id: "pl/titan/application/bootstrap"
slug: "/pl/docs/titan/application/bootstrap"
title: "Inicjalizacja (Bootstrap)"
description: "Jak w praktyce działają Application.create i start."
locale: "pl"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Inicjalizacja (Bootstrap) {#bootstrap}

Bootstrap to pomost między „Mam klasę” a „Mam działającą usługę”. Trzy kroki, w następującej kolejności.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Krok 1 — `Application.create(...)` {#step-1--applicationcreate}

Dwa przeciążenia:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Powiązane funkcje pomocnicze:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` to nie `Application.create`.** Zarówno główny punkt wejścia pakietu, jak i
> `@omnitron-dev/titan/application` eksportują ten sam cienki, synchroniczny wrapper
> `createApp` nad konstruktorem (`new Application(options)`). **Nie** rejestruje on
> modułu głównego ani modułów rdzeniowych i nie uruchamia automatycznego wykrywania —
> dzieje się to wewnątrz asynchronicznej fabryki `Application.create` (lub leniwie podczas
> `start()`). Użyj `Application.create({ modules: [...] })`, gdy chcesz mieć pełne powiązanie
> zależności od razu na starcie.

Co dzieje się wewnątrz `create`:

1. **Instancja aplikacji** — `new Application(options)` tworzy instancję wraz z jej
   kontenerem, maszyną stanów cyklu życia, rejestrem modułów oraz koordynatorem
   zamykania.
2. **Rejestracja modułu głównego** — jeśli jako pierwszy argument przekazano klasę
   modułu, zostaje ona zarejestrowana.
3. **Moduły rdzeniowe** — o ile nie ustawiono `disableCoreModules: true`,
   rejestrowane są moduły `ConfigModule` oraz `LoggerModule`.
4. **Automatyczne wykrywanie** — jeśli ustawiono `autoDiscovery: true` lub
   `scanPaths`, moduły są wyszukiwane w systemie plików (domyślnie wyłączone).
5. **Dodatkowe moduły** — następnie rejestrowane jest wszystko z `options.modules`,
   a elementy z `options.imports` są importowane po tokenie.
6. **Providery poziomu głównego** — jeśli ustawiono `options.providers`, syntetyczny
   moduł główny opakowuje je i rejestruje każdy z nich w kontenerze.
7. **Natychmiastowa inicjalizacja singletonów** — uruchamiana jest metoda
   `container.eagerlyInitialize()`, dzięki czemu zależności międzymodułowe są gotowe
   do rozwiązania w momencie wywołania hooków cyklu życia.

Po powrocie z `create` kontener jest w pełni skonfigurowany, ale **nie został jeszcze
wywołany żaden hook cyklu życia**. Stan aplikacji to `Created`.

## Krok 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Co dzieje się po kolei:

1. **Zmiana stanu** — `Created → Starting`. Kontrolę przejmuje maszyna stanów
   cyklu życia.
2. **Faza `onInit` (providery)** — każdy provider implementujący `OnInit`
   (lub posiadający metodę `@PostConstruct`) jest uruchamiany w **kolejności zależności**.
3. **Faza `onStart` (moduły i hooki aplikacji)** — każda zarejestrowana klasa `@Module`
   implementująca `onStart(app)` uruchamia się w kolejności zależności modułów, a następnie
   wykonywane są callbacki `app.onStart()`. (Kontener Nexus DI **nie** wywołuje `onStart()`
   na poszczególnych providerach `@Injectable()` / `@Service()` — zobacz
   [Cykl życia](./lifecycle.md)).
4. **Zmiana stanu** — `Starting → Started`.

Po zakończeniu `start` providery mają już za sobą `onInit`, a moduły wykonały
`onStart`. Aplikacja jest **gotowa do pracy**.

> **Uwaga implementacyjna.** Powyższe fazy stanowią *kontrakt* gwarantowany przez
> framework, a nie dosłowne odwzorowanie 1:1 kolejności wywołań wewnątrz
> `_doStart`. W praktyce kontener Nexus wywołuje większość hooków `onInit` / `@PostConstruct`
> providerów już podczas natychmiastowej inicjalizacji singletonów wykonywanej wewnątrz
> `Application.create` (oraz końcowego przebiegu `container.initialize()` na końcu `start`),
> natomiast hooki `onStart` modułów uruchamiają się podczas `start`. Możesz polegać na tym,
> że `onInit` danego providera zakończy się przed jego własnym `onStart`, a obie fazy
> respektują kolejność zależności. Nie polegaj natomiast na bezwzględnym przeplataniu się
> w czasie faz niepowiązanych ze sobą providerów.

Błąd w dowolnej fazie przerywa uruchamianie, wycofuje moduły, które dotarły do
`onStart` (w odwrotnej kolejności) poprzez ich `onStop`, zwalnia zasoby kontenera,
przechodzi w stan `Failed` i odrzuca obietnicę z oryginalnym błędem.

## Krok 3 — działanie aplikacji {#step-3--running}

Pomiędzy `start` a `stop` aplikacja sama w sobie niemal nic nie robi. Jądro czeka,
nasłuchując na:

- Wywołanie `stop()`.
- Powiązany sygnał systemu operacyjnego (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Nieprzechwycony wyjątek lub nieobsłużone odrzucenie obietnicy (konfigurowalne).

Gdy któreś z tych zdarzeń wystąpi, jądro przechodzi w stan `Stopping` i uruchamia
koordynatora zamykania (zobacz [Zamykanie aplikacji](./shutdown.md)).

## Przydatne warianty {#useful-variants}

### `createAndStartApp` — gdy chcesz połączyć oba wywołania {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Sygnatura (z rzeczywistego kodu źródłowego):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Funkcja wywołuje `createApp(...)`, rejestruje wszystkie moduły z listy za pomocą
`app.use()`, a następnie oczekuje na `app.start()`. Używaj jej, gdy nie potrzebujesz
pośredniego stanu `Created`.

### `titan()` — najprostszy punkt wejścia {#titan--the-simplest-entry-point}

Simple API z `@omnitron-dev/titan/application` (domyślny eksport
`@omnitron-dev/titan/application`; główny punkt wejścia pakietu `@omnitron-dev/titan`
nie ma domyślnego eksportu) opakowuje całość:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Rozsądne ustawienia domyślne: czytelne logowanie w trybie deweloperskim, JSON na
produkcji, włączone łagodne zamykanie (graceful shutdown) oraz skonfigurowane ścieżki
skanowania. Sprawdza się w prototypach i małych aplikacjach; w środowiskach produkcyjnych
używaj jawnie `Application.create`, aby konfiguracja była w pełni widoczna.

## Diagnostyka bootstrapu {#bootstrap-diagnostics}

Ustaw `debug: true` lub `logging: { level: 'debug' }`, aby zobaczyć każdą fazę
w logach strukturalnych. Szukaj pól `phase` i `provider`, aby prześledzić kolejność
wykonywania cyklu życia.

## Antywzorce {#anti-patterns}

- **Dwukrotne wywoływanie `start`.** Po pierwszym udanym uruchomieniu kolejne
  wywołanie nie robi nic, ale poleganie na idempotentności ukrywa błędy.
- **Logowanie z konstruktorów.** Konstruktory uruchamiają się podczas rozwiązywania
  zależności w kontenerze, zanim `LoggerModule` w pełni wystartuje. Używaj zamiast
  tego `onInit` lub `onStart`.
- **Otwieranie połączeń w konstruktorach.** Konstruktory powinny być lekkie.
  Kosztowne zasoby otwieraj w `onStart`.
- **Przechwytywanie błędów `start` i kontynuowanie działania.** Nieudane wywołanie
  `start` pozostawia aplikację w stanie `Failed`. Rzuć błąd ponownie i pozwól
  nadzorcy procesów (supervisor) zrestartować proces.
