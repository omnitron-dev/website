---
sidebar_position: 1
id: "pl/titan/application/bootstrap"
slug: "/pl/docs/titan/application/bootstrap"
title: "Rozruch"
description: "Jak w rzeczywistości działają Application.create i start."
locale: "pl"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Rozruch {#bootstrap}

Rozruch to pomost między etapem „mam klasę” a etapem „mam działającą usługę”. Trzy kroki, dokładnie w tej kolejności.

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

> **`createApp` to nie `Application.create`.** Funkcja `createApp`
> eksportowana z głównego punktu wejścia pakietu jest cienkim, synchronicznym
> wrapperem na konstruktor (`new Application(options)`). **Nie** rejestruje
> ona modułu głównego, modułów bazowych ani nie uruchamia automatycznego
> wykrywania (auto-discovery) — dzieje się to wewnątrz asynchronicznej
> fabryki `Application.create` (lub leniwie podczas `start()`). Użyj
> `Application.create({ modules: [...] })`, gdy potrzebujesz pełnego spięcia
> zależności od razu na starcie. (W uproszczonym API `@omnitron-dev/titan/application`
> istnieje osobna funkcja `createApp`, która *jest* powiązana z `Application.create`,
> jednak eksport w głównym pliku indeksowym pakietu to wersja synchroniczna.)

Co dzieje się wewnątrz `create`:

1. **Instancja aplikacji** — `new Application(options)` tworzy
   instancję wraz z jej kontenerem, maszyną stanów cyklu życia,
   rejestrem modułów oraz koordynatorem zamykania.
2. **Rejestracja modułu głównego** — jeśli jako pierwszy argument
   przekazano klasę modułu, zostaje ona zarejestrowana.
3. **Moduły bazowe** — o ile nie ustawiono `disableCoreModules: true`,
   rejestrowane są `ConfigModule` oraz `LoggerModule`.
4. **Automatyczne wykrywanie** — jeśli ustawiono `autoDiscovery: true`
   lub `scanPaths`, moduły są wykrywane w systemie plików (domyślnie
   wyłączone).
5. **Dodatkowe moduły** — wszystko z `options.modules` jest rejestrowane
   w następnej kolejności; wszystko z `options.imports` jest importowane
   po tokenie.
6. **Providery poziomu głównego** — jeśli ustawiono `options.providers`,
   syntetyczny moduł główny opakowuje je i rejestruje każdy z nich
   w kontenerze.
7. **Zachłanna inicjalizacja singletonów** — uruchamia się
   `container.eagerlyInitialize()`, dzięki czemu zależności międzymodułowe
   są gotowe do rozwiązania w momencie wywołania hooków cyklu życia.

Po zakończeniu `create` kontener jest w pełni skonfigurowany, ale **nie
wywołano jeszcze żadnego hooka cyklu życia**. Stan aplikacji to `Created`.

## Krok 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Co dzieje się po kolei:

1. **Przejście stanu** — `Created → Starting`. Kontrolę przejmuje
   maszyna stanów cyklu życia.
2. **Faza `onInit`** — każdy provider implementujący `OnInit` (lub
   posiadający metodę `@PostConstruct`) uruchamia się w **kolejności
   zależności**.
3. **Faza `onStart`** — każdy provider implementujący `OnStart`
   uruchamia się w kolejności zależności. To w tym miejscu większość
   modułów otwiera połączenia zewnętrzne.
4. **Przejście stanu** — `Starting → Started`.

Po pomyślnym zakończeniu `start` każdy provider ma już za sobą wywołanie
`onInit` i `onStart`. Aplikacja **działa**.

> **Uwaga implementacyjna.** Powyższe fazy to *kontrakt* gwarantowany
> przez framework, a nie dosłowne odwzorowanie 1:1 kolejności wywołań
> wewnątrz `_doStart`. W praktyce kontener Nexus uruchamia większość
> hooków `onInit` / `@PostConstruct` providerów podczas zachłannej
> inicjalizacji singletonów wewnątrz `Application.create` (oraz
> końcowego przebiegu `container.initialize()` na końcu `start`), podczas
> gdy hooki `onStart` modułów wykonują się w trakcie `start`. Na czym
> możesz polegać: `onInit` danego providera kończy się przed jego
> własnym `onStart`, a oba respektują kolejność zależności. Nie
> uzależniaj logiki od bezwzględnego przeplatania się w czasie faz
> niepowiązanych ze sobą providerów.

Błąd w dowolnej fazie przerywa uruchamianie, wycofuje moduły, które
dotarły do `onStart` (w odwrotnej kolejności) poprzez ich `onStop`,
zwalnia zasoby kontenera, przechodzi do stanu `Failed` i odrzuca promise
oryginalnym błędem.

## Krok 3 — działanie {#step-3--running}

Między `start` a `stop` sama aplikacja nie robi niemal nic. Jądro
czeka, nasłuchując na:

- Wywołanie `stop()`.
- Powiązany sygnał systemu operacyjnego (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Nieprzechwycony wyjątek lub nieobsłużone odrzucenie promise (konfigurowalne).

Gdy wystąpi jedno z tych zdarzeń, jądro przechodzi w stan `Stopping`
i uruchamia koordynator zamykania (zobacz [Zamykanie](./shutdown.md)).

## Przydatne warianty {#useful-variants}

### `createAndStartApp` — gdy chcesz wywołać obie metody naraz {#createandstartapp--when-you-want-both-calls-together}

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

Funkcja wywołuje `createApp(...)`, rejestruje moduły z listy poprzez
`app.use()`, a następnie oczekuje na `app.start()`. Używaj jej, gdy
nie potrzebujesz pośredniego stanu `Created`.

### `titan()` — najprostszy punkt wejścia {#titan--the-simplest-entry-point}

Uproszczone API w `@omnitron-dev/titan/application` (re-eksportowane
jako domyślny eksport pakietu) opakowuje wszystko:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Rozsądne wartości domyślne: czytelne logowanie w trybie dev, JSON
na produkcji, włączone łagodne zamykanie (graceful shutdown),
skonfigurowane ścieżki skanowania. Używaj do prototypów i małych
aplikacji; w przypadku stosów produkcyjnych stosuj jawnie
`Application.create`, aby konfiguracja była widoczna.

## Diagnostyka rozruchu {#bootstrap-diagnostics}

Ustaw `debug: true` lub `logging: { level: 'debug' }`, aby zobaczyć
każdą fazę w logu ustrukturyzowanym. Szukaj pól `phase` oraz `provider`,
aby prześledzić kolejność cyklu życia.

## Antywzorce {#anti-patterns}

- **Dwukrotne wywoływanie `start`.** Po pierwszym udanym uruchomieniu
  jest to operacja pusta (no-op), ale poleganie na idempotentności
  ukrywa błędy.
- **Logowanie z konstruktorów.** Konstruktory wykonują się podczas
  rozwiązywania zależności w kontenerze, zanim `LoggerModule` w pełni
  wystartuje. Użyj zamiast tego `onInit` lub `onStart`.
- **Otwieranie połączeń w konstruktorach.** Konstruktory powinny być
  lekkie. Kosztowne zasoby otwieraj w `onStart`.
- **Przechwytywanie błędów `start` i kontynuowanie pracy.** Nieudane
  `start` pozostawia aplikację w stanie `Failed`. Rzuć błąd dalej
  i pozwól nadzorcy (supervisor) zrestartować proces.
