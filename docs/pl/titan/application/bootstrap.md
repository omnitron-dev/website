---
sidebar_position: 1
id: "pl/titan/application/bootstrap"
slug: "/pl/docs/titan/application/bootstrap"
title: "Bootstrap aplikacji"
description: "Jak w rzeczywistości działają Application.create i start."
locale: "pl"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Bootstrap aplikacji {#bootstrap}

Bootstrap to pomost między „mam klasę” a „mam działającą usługę”. Trzy kroki, dokładnie w tej kolejności.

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
> nad konstruktorem (`new Application(options)`). **Nie** rejestruje on modułu głównego,
> modułów bazowych ani nie uruchamia automatycznego wykrywania (auto-discovery) — dzieje się to
> wewnątrz asynchronicznej fabryki `Application.create` (lub leniwie podczas `start()`).
> Użyj `Application.create({ modules: [...] })`, gdy chcesz od razu skonfigurować pełne wiązanie.

Co dzieje się wewnątrz `create`:

1. **Instancja aplikacji** — `new Application(options)` tworzy instancję wraz z jej
   kontenerem, maszyną stanów cyklu życia, rejestrem modułów oraz koordynatorem
   zamykania.
2. **Rejestracja modułu głównego** — jeśli jako pierwszy argument przekazano klasę
   modułu, zostaje ona zarejestrowana.
3. **Usługi bazowe** — o ile nie ustawiono `disableCoreModules: true`, rejestrowane są
   `ConfigModule`, `LoggerModule` **oraz** singleton instancji `Netron`
   (`NETRON_TOKEN`, skonfigurowany na podstawie `config.netron`).
4. **Automatyczne wykrywanie (auto-discovery)** — jeśli ustawiono `autoDiscovery: true`
   lub `scanPaths`, moduły są wyszukiwane w systemie plików (domyślnie wyłączone).
5. **Dodatkowe moduły** — następnie rejestrowane jest wszystko z `options.modules`;
   wszystko z `options.imports` jest importowane po tokenie.
6. **Providery na poziomie głównym** — jeśli ustawiono `options.providers`, każda
   krotka `[token, providerDef]` jest rejestrowana bezpośrednio w kontenerze
   (bez `{ override: true }`, więc kolizja z istniejącym tokenem modułu rzuca
   `DuplicateRegistrationError`).
7. **Wczesna inicjalizacja singletonów (eager init)** — uruchamiana jest metoda
   `container.eagerlyInitialize()`, która rozwiązuje wczesne singletony (wykonując od razu
   ich hooki `@PostConstruct` / `onInit()` — jeśli `onInit()` wczesnego providera rzuci
   błąd, samo `Application.create()` odrzuca obietnicę przed wywołaniem `app.start()`).

Po powrocie z `create` kontener jest powiązany, a wczesne providery są
zainicjalizowane, natomiast hooki `onStart` modułów nie zostały jeszcze wywołane. Stan aplikacji to
`Created`.

## Krok 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Co dzieje się po kolei:

1. **Zmiana stanu** — `Created → Starting`. Kontrolę przejmuje maszyna stanów cyklu
   życia.
2. **Faza `onInit` (providery)** — wczesne singletony wykonały już fail-fast `onInit` /
   `@PostConstruct` w **kolejności zależności** podczas `eagerlyInitialize()` w
   `Application.create()`; na końcu `start()` metoda `container.initialize()` przechodzi
   przez pozostałe niezainicjalizowane hooki współbieżnie za pomocą `Promise.all`
   (przechwytując i logując błędy hooków bez przerywania uruchamiania).
3. **Faza `onStart` (moduły i hooki aplikacji)** — każda zarejestrowana klasa `@Module`
   implementująca `onStart(app)` uruchamia się w kolejności zależności modułów, a po nich
   wykonywane są callbacki `app.onStart()`. (Nexus DI **nie** wywołuje `onStart()` na
   pojedynczych providerach `@Injectable()` / `@Service()` — zobacz
   [Cykl życia](./lifecycle.md).)
4. **Zmiana stanu** — `Starting → Started`.

Po zakończeniu `start` providery mają za sobą `onInit`, a moduły `onStart`.
Aplikacja **działa na żywo**.

> **Uwaga implementacyjna.** Działające w trybie fail-fast i w kolejności zależności `onInit` /
> `@PostConstruct` providerów wykonują się podczas `eagerlyInitialize()` w `Application.create()`,
> natomiast przebieg `container.initialize()` pod koniec `start()` wywołuje
> pozostałe niezainicjalizowane hooki współbieżnie przez `Promise.all` i loguje
> błędy bez przerywania startu. Hooki `onStart(app)` modułów wykonują się sekwencyjnie
> w kolejności zależności podczas `start()`. Na czym możesz polegać: wczesne
> singletony kończą `onInit` w kolejności zależności przed uruchomieniem jakiegokolwiek `onStart`
> modułu. Nie polegaj na bezwzględnym przeplataniu się w czasie rzeczywistym faz
> niepowiązanych providerów.

Błąd w dowolnej fazie przerywa uruchamianie, wycofuje moduły, które
dotarły do `onStart` (w odwrotnej kolejności) poprzez ich `onStop`, zwalnia
kontener, przechodzi do stanu `Failed` i odrzuca obietnicę z oryginalnym
błędem.

## Krok 3 — działanie {#step-3--running}

Pomiędzy `start` a `stop` aplikacja sama w sobie nie robi prawie nic.
Jądro (kernel) czeka, nasłuchując na:

- Wywołanie `stop()`.
- Powiązany sygnał systemu operacyjnego (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Nieprzechwycony wyjątek lub nieobsłużone odrzucenie obietnicy (konfigurowalne).

Gdy któreś z powyższych wystąpi, jądro przechodzi do stanu `Stopping` i
uruchamia koordynator zamykania (zobacz [Zamykanie](./shutdown.md)).

## Przydatne warianty {#useful-variants}

### `createAndStartApp` — gdy chcesz połączyć oba wywołania {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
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

Funkcja wywołuje `createApp(...)`, rejestruje każdą instancję `IModule` z listy
przez `app.use()`, a następnie oczekuje na `app.start()`. Przekazuj tutaj utworzone obiekty
`IModule` (nie konstruktory klas); dla klas z dekoratorem `@Module` lub modułów
dynamicznych (`forRoot()`) użyj `Application.create({ modules: [AppModule] })`,
a następnie `await app.start()`. Użyj `createAndStartApp`, gdy masz instancje `IModule`
i nie potrzebujesz pośredniego stanu `Created`.

### `titan()` — najprostszy punkt wejścia {#titan--the-simplest-entry-point}

Simple API w `@omnitron-dev/titan/application` (domyślny eksport pakietu
`@omnitron-dev/titan/application`; główny punkt wejścia `@omnitron-dev/titan` nie ma
domyślnego eksportu) opakowuje wszystko:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Inteligentne wartości domyślne: czytelne logowanie w trybie dev, JSON w trybie prod,
włączone łagodne zamykanie (graceful shutdown), ustawione ścieżki skanowania. Używaj do prototypów
i małych aplikacji; w przypadku stosów produkcyjnych korzystaj jawnie z `Application.create`,
aby konfiguracja była widoczna.

## Diagnostyka rozruchu {#bootstrap-diagnostics}

Ustaw `debug: true` lub `logging: { level: 'debug' }`, aby zobaczyć każdą fazę
w ustrukturyzowanym logu. Szukaj pól `phase` oraz `provider`, aby
prześledzić kolejność cyklu życia.

## Antywzorce {#anti-patterns}

- **Dwukrotne wywołanie `start`.** Gdy `app.state === 'started'`, drugie
  wywołanie `app.start()` rzuca `Conflict` (`409` —
  `'Application is already started or starting'`); jedynie równoległe wywołania w trakcie,
  gdy aplikacja nadal znajduje się w stanie `Starting`, łączą się w ramach trwającej obietnicy startu.
- **Logowanie z konstruktorów.** Konstruktory wykonują się podczas rozwiązywania zależności
  w kontenerze, zanim `LoggerModule` w pełni się uruchomi. Zamiast tego użyj `onInit`
  lub `onStart`.
- **Otwieranie połączeń w konstruktorach.** Konstruktory powinny być
  tanie. Kosztowne zasoby otwieraj w `onStart`.
- **Przechwytywanie błędów `start` i kontynuowanie pracy.** Nieudane `start`
  pozostawia aplikację w stanie `Failed`. Rzuć błąd ponownie i pozwól nadzorcy (supervisor)
  zrestartować proces.
