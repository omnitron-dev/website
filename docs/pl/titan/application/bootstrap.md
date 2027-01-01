---
sidebar_position: 1
id: "pl/titan/application/bootstrap"
slug: "/pl/docs/titan/application/bootstrap"
title: "Rozruch aplikacji"
description: "Jak faktycznie działają Application.create i start."
locale: "pl"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Rozruch aplikacji {#bootstrap}

Rozruch (bootstrap) to pomost między etapem „mam klasę” a „mam działającą usługę”. Obejmuje trzy kroki w ściśle określonej kolejności.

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
> `@omnitron-dev/titan/application` eksportują ten sam cienki, synchroniczny wrapper `createApp`
> wokół konstruktora (`new Application(options)`). Nie rejestruje on **ani** głównego modułu,
> **ani** modułów rdzeniowych, ani nie uruchamia automatycznego wykrywania (auto-discovery) — dzieje się to
> dopiero w asynchronicznej fabryce `Application.create` (lub leniwie podczas `start()`).
> Użyj `Application.create({ modules: [...] })`, gdy chcesz mieć pełne okablowanie zależności od razu na starcie.

Co dzieje się wewnątrz `create`:

1. **Instancja aplikacji** — `new Application(options)` tworzy
   instancję wraz z jej kontenerem, maszyną stanów cyklu życia, rejestrem
   modułów oraz koordynatorem zamykania.
2. **Rejestracja głównego modułu** — jeśli przekazałeś klasę modułu jako
   pierwszy argument, zostaje ona zarejestrowana.
3. **Usługi rdzeniowe** — o ile nie ustawiono `disableCoreModules: true`,
   rejestrowane są `ConfigModule`, `LoggerModule` **oraz** singleton instancji `Netron`
   (`NETRON_TOKEN`, konfigurowany na podstawie `config.netron`).
4. **Automatyczne wykrywanie** — jeśli ustawiono `autoDiscovery: true` lub `scanPaths`,
   moduły są wyszukiwane w systemie plików (domyślnie wyłączone).
5. **Dodatkowe moduły** — w następnej kolejności rejestrowane są wszystkie pozycje z `options.modules`;
   wszystko z `options.imports` jest importowane według tokenu.
6. **Providery poziomu głównego** — jeśli podano `options.providers`, każda
   krotka `[token, providerDef]` jest rejestrowana bezpośrednio w kontenerze
   (bez `{ override: true }`, więc kolizja z istniejącym tokenem modułu
   rzuca `DuplicateRegistrationError`).
7. **Gorliwa inicjalizacja singletonów** — wywoływana jest metoda `container.eagerlyInitialize()`,
   która rozwiązuje gorliwe singletony (uruchamiając na tym etapie ich hooki `@PostConstruct` / `onInit()` —
   jeśli `onInit()` gorliwego providera rzuci wyjątek, sama metoda `Application.create()`
   zostanie odrzucona jeszcze przed osiągnięciem `app.start()`).

Po powrocie z `create` kontener ma już skonfigurowane powiązania, a gorliwe providery są
zainicjalizowane, natomiast hooki `onStart` modułów jeszcze nie zostały wywołane. Stan aplikacji to
`Created`.

## Krok 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Co dzieje się po kolei:

1. **Przejście stanu** — `Created → Starting`. Kontrolę przejmuje maszyna stanów
   cyklu życia.
2. **Faza `onInit` (providery)** — każdy provider implementujący `OnInit`
   (lub posiadający metodę `@PostConstruct`) jest uruchamiany w **kolejności zależności**.
3. **Faza `onStart` (moduły i hooki aplikacji)** — każda zarejestrowana klasa `@Module`
   implementująca `onStart(app)` jest uruchamiana w kolejności zależności modułów, a następnie
   wywoływane są callbacki `app.onStart()`. (Kontener Nexus DI **nie** wywołuje `onStart()` na
   pojedynczych providerach `@Injectable()` / `@Service()` — zobacz
   [Cykl życia](./lifecycle.md).)
4. **Przejście stanu** — `Starting → Started`.

Po zakończeniu `start` providery mają za sobą wykonanie `onInit`, a moduły wykonały `onStart`.
Aplikacja jest **gotowa do działania**.

> **Uwaga implementacyjna.** Powyższe fazy stanowią *kontrakt* gwarantowany przez
> framework, a nie dosłowne odwzorowanie 1:1 kolejności wywołań wewnątrz
> `_doStart`. W praktyce kontener Nexus uruchamia większość hooków
> `onInit` / `@PostConstruct` providerów podczas gorliwej inicjalizacji
> singletonów wewnątrz `Application.create` (oraz końcowego przebiegu
> `container.initialize()` na końcu `start`), podczas gdy hooki `onStart` modułów
> są wykonywane w trakcie `start`. Na czym możesz polegać: `onInit` danego providera
> kończy się przed jego własnym `onStart`, a oba etapy respektują
> kolejność zależności. Nie polegaj natomiast na bezwzględnym przeplataniu się w czasie
> faz niepowiązanych ze sobą providerów.

Błąd w dowolnej fazie przerywa uruchamianie, wycofuje moduły, które
dotarły do `onStart` (w odwrotnej kolejności), poprzez ich metodę `onStop`, zwalnia zasoby
kontenera, przełącza stan na `Failed` i odrzuca obietnicę z oryginalnym
błędem.

## Krok 3 — działanie {#step-3--running}

Między `start` a `stop` sama aplikacja nie robi prawie nic.
Jądro czeka, nasłuchując na:

- Wywołanie `stop()`.
- Powiązany sygnał systemu operacyjnego (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Nieprzechwycony wyjątek lub nieobsłużone odrzucenie obietnicy (konfigurowalne).

Gdy wystąpi jedno z powyższych zdarzeń, jądro przechodzi do stanu `Stopping` i
uruchamia koordynator zamykania (zobacz [Zamykanie aplikacji](./shutdown.md)).

## Przydatne warianty {#useful-variants}

### `createAndStartApp` — gdy potrzebujesz obu wywołań naraz {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Sygnatura (bezpośrednio z kodu źródłowego):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Funkcja wywołuje `createApp(...)`, rejestruje wszystkie moduły z
listy za pomocą `app.use()`, a następnie oczekuje na `app.start()`. Używaj jej, gdy nie
potrzebujesz pośredniego stanu `Created`.

### `titan()` — najprostszy punkt wejścia {#titan--the-simplest-entry-point}

Interfejs Simple API w `@omnitron-dev/titan/application` (domyślny eksport modułu
`@omnitron-dev/titan/application`; główny punkt wejścia pakietu `@omnitron-dev/titan` nie ma
eksportu domyślnego) opakowuje całość w jedno wywołanie:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Rozsądne wartości domyślne: czytelne logowanie w trybie deweloperskim, JSON na produkcji, włączone
łagodne zamykanie (graceful shutdown), skonfigurowane ścieżki skanowania. Sprawdza się przy prototypach
i małych aplikacjach; w przypadku stosów produkcyjnych używaj jawnie `Application.create`, aby
konfiguracja była w pełni widoczna.

## Diagnostyka rozruchu {#bootstrap-diagnostics}

Ustaw `debug: true` lub `logging: { level: 'debug' }`, aby zobaczyć każdą fazę
w ustrukturyzowanych logach. Szukaj pól `phase` oraz `provider`, aby
śledzić kolejność cyklu życia.

## Antywzorce {#anti-patterns}

- **Dwukrotne wywołanie `start`.** Gdy `app.state === 'started'`, drugie
  wywołanie `app.start()` rzuca `Conflict` (`409` —
  `'Application is already started or starting'`); jedynie równoległe wywołania w czasie,
  gdy aplikacja wciąż znajduje się w stanie `Starting`, łączą się w ramach trwającej obietnicy startu.
- **Logowanie w konstruktorach.** Konstruktory działają podczas rozwiązywania zależności w kontenerze,
  zanim `LoggerModule` zostanie w pełni uruchomiony. Zamiast tego użyj `onInit`
  lub `onStart`.
- **Otwieranie połączeń w konstruktorach.** Konstruktory powinny być
  tanie obliczeniowo. Kosztowne zasoby otwieraj w `onStart`.
- **Przechwytywanie błędów `start` i kontynuowanie pracy.** Nieudany `start`
  pozostawia aplikację w stanie `Failed`. Rzuć błąd ponownie i pozwól nadzorcy (supervisor)
  zrestartować proces.
