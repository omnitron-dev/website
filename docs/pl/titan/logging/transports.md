---
sidebar_position: 2
id: "pl/titan/logging/transports"
slug: "/pl/docs/titan/logging/transports"
title: "Transporty logów"
description: "Dokąd trafiają rekordy logów — asynchroniczny stdout, dodatkowe strumienie docelowe oraz asynchroniczny interfejs ITransport."
locale: "pl"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transporty logów {#log-transports}

Loggerem w Titan jest Pino. Każda linia logu trafia na stdout (asynchronicznie lub przez `multistream`, gdy skonfigurowano dodatkowe ujścia). Ponadto masz **dwa** sposoby kierowania rekordów w inne miejsca:

- **`destinations`** — surowe strumienie Pino. Każdy z nich otrzymuje zserializowaną linię JSON jako `Buffer`/fragment danych i jest podłączany bezpośrednio do mechanizmu `multistream` w Pino.
- **`transports`** (`ITransport`) — obiekty, których metoda `write(log)` otrzymuje każdy **w pełni zserializowany rekord sparsowany z powrotem do obiektu**, dostarczany **poza** gorącą ścieżką Pino i **odizolowany** w bloku try/catch. Metoda `flush()` jest oczekiwana przez `LoggerService.flush()`.

Oba mechanizmy są gotowe do użycia. Na tej stronie omówiono ścieżkę zapisu, następnie `destinations`, potem `transports`, a na końcu kryteria wyboru właściwego rozwiązania.

## Rzeczywista ścieżka zapisu: asynchroniczne strumienie Pino {#the-real-write-path-async-pino-streams}

Podczas uruchamiania modułu (`LoggerModule.forRoot(...)`) `LoggerService` tworzy główny logger Pino w jednym z poniższych wariantów:

- **Brak `destinations`, brak `transports`, wyjście JSON** — Pino zapisuje do **asynchronicznego strumienia wyjściowego stdout** (`pino.destination({ dest: 1, sync: false })`). Wywołania logowania nie blokują pętli zdarzeń na wywołaniu systemowym `write()`. Jest to ustawienie domyślne w niemal każdej aplikacji produkcyjnej.
- **Czytelne formatowanie (pretty output), brak dodatkowych ujść** — Pino zapisuje przez strumień `pino-pretty` bezpośrednio na stdout (zobacz [Format wyjściowy](./overview.md)).
- **Skonfigurowane `destinations` i/lub `transports`** — Pino zapisuje przez `multistream` do strumienia stdout **oraz** każdego strumienia z `destinations` **oraz** (gdy dodano przynajmniej jeden transport) pojedynczego strumienia rozsyłającego (fan-out), który obsługuje ujścia `ITransport`. Każdy dostarczony przez użytkownika strumień `destinations` jest opakowany w **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`), który obsługuje opcję `delivery?: 'sync' | 'async'`, ogranicza buforowane dane oczekujące do **1 MiB** (`MAX_PENDING_BYTES`), wymusza **30-sekundowy** limit czasu potwierdzenia zapisu oraz izoluje błędy strumienia, dzięki czemu wolne lub zawodzące ujście nigdy nie przełączy wrappera w stan błędu `Writable` ani nie zablokuje sąsiednich strumieni.

Źródło: gałąź wyboru strumieni w `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) oraz `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Rozsyłanie do dodatkowych strumieni za pomocą `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` to niskopoziomowy sposób oparty na surowych strumieniach, pozwalający wysyłać te same linie logów JSON w miejsca inne niż stdout — do pliku, gniazda sieciowego lub drugiego ujścia. Każdy wpis to surowy `WritableStream` albo obiekt `{ stream, level?, delivery?: 'sync' | 'async' }`, który otrzymuje sformatowany przez Pino JSON jako fragment danych:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Stan buforowania, odrzuconych rekordów i błędów dla poszczególnych ujść można sprawdzić w czasie działania aplikacji za pomocą `loggerService.getSinkHealth(): LogSinkHealth[]`.

Strumień stdout jest zawsze dołączany jako pierwszy strumień; Twoje wpisy są dodawane obok niego. Dla celów plikowych użyj `pino.destination()` lub `fs.createWriteStream()`. Opcja jest otypowana w `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` w `logger.types.ts`).

### Asynchroniczny stdout i zamykanie procesu {#async-stdout-and-shutdown}

Gdy stdout działa jako strumień asynchroniczny, zbuforowane linie mogą zostać utracone w razie nagłego zabicia procesu. Aby odzyskać jak najwięcej danych podczas czystego wyjścia, `LoggerService` instaluje globalny dla całego procesu hook opróżniania buforów na zdarzeniach `beforeExit`, `SIGTERM` oraz `SIGINT`, który wywołuje `flushSync()` na wszystkich aktywnych asynchronicznych strumieniach docelowych (`LoggerService.installFlushOnExit`). Sygnał `SIGKILL` nadal powoduje utratę nieopróżnionych danych — w przestrzeni użytkownika nie da się przed tym zabezpieczyć.

Hook opróżniania jest instalowany **raz na proces** i przechowuje strumień docelowy każdej instancji `LoggerService` we wspólnym zbiorze `Set`, dzięki czemu wielokrotne inicjalizacje (testy, hot-reload) ani nie pomijają opróżniania, ani nie wykonują go podwójnie.

## Interfejs `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Wymagane są tylko `name` i `write`; `flush` jest opcjonalne. Nie ma metody `dispose()`, hooka `filter` ani opcji `bufferSize`/`flushEveryMs`. (Definicja: interfejs `ITransport` w `logger.types.ts`.)

### Jak wywoływana jest metoda `write()` {#how-write-is-driven}

Metoda `write()` skonfigurowanego transportu **jest wywoływana dla każdej linii logu**, z następującymi gwarancjami (`LoggerService.createTransportFanout`):

- **Otrzymuje w pełni zserializowany rekord sparsowany z powrotem do obiektu.** Strumień rozsyłający działa w `multistream` Pino, więc dostaje dokładnie to, co emituje Pino — JSON, który usługa przetwarza przez `JSON.parse` przed wywołaniem `write(record)`. (Jeśli linia z jakiegoś powodu nie jest poprawnym JSON-em, przekazywany jest surowy ciąg znaków).
- **Po procesorach i po filtrze poziomu.** Rekordy trafiają tutaj po ich przekształceniu lub odrzuceniu przez [potok procesorów](./processors.md) oraz wyłącznie dla logów, które przeszły przez filtr poziomu.
- **Poza gorącą ścieżką.** Dostarczenie jest odraczane o jedno makrozdarzenie (`setImmediate`), więc wolna lub synchroniczna metoda `transport.write` nigdy nie zablokuje gorącej ścieżki Pino (`setImmediate` w `createTransportFanout`).
- **Ograniczone i odizolowane pod względem błędów.** Każdy transport działa przez `deliverTransport()` we własnym bloku try/catch z **5-sekundowym** limitem czasu potwierdzenia (odrzucając zapisy w oknach trwającego przetwarzania lub backoffu zamiast tworzyć nieograniczone kolejki); odrzucone obietnice są rejestrowane w stanie zdrowia ujścia bez przerywania logowania ani wpływania na sąsiednie transporty.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

Metoda `LoggerService.flush()` potwierdza zapis we wszystkich chronionych strumieniach `destinations` i oczekuje na zakończenie wywołania `flush()` we wszystkich podłączonych transportach definiujących tę metodę (`LoggerService.flush`). Jeśli jakiekolwiek ujście docelowe lub transport ma niepotwierdzone bajty, odrzucone bajty lub zarejestrowane błędy dostarczania, **`flush()` rzuca wyjątek `AggregateError`** zamiast cicho kończyć działanie powodzeniem. Liczniki stanu ujść można w dowolnym momencie sprawdzić za pomocą `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Zastrzeżenie: konfiguruj transporty w `forRoot` {#caveat-configure-transports-at-forroot}

Strumień rozsyłający obsługujący transporty jest tworzony **podczas inicjalizacji** i tylko wtedy, gdy w tym momencie dodano co najmniej jeden transport — to gałąź `multistream` podpina go do potoku (gałąź `multistream` w `LoggerService.initialize`). Konsekwencje:

- **Konfiguruj transporty w `forRoot`** (lub przez konstruktor), aby zagwarantować dostarczanie. Aktualna lista `this.transports` jest odczytywana przy każdym zapisie, więc wszystkie transporty dodane podczas inicjalizacji otrzymują rekordy.
- **`addTransport()` po inicjalizacji** działa **tylko wtedy, gdy logger został zainicjalizowany z co najmniej jednym transportem** (ponieważ to wtedy powstał strumień rozsyłający; odczytywana przez niego aktualna lista uwzględnia wówczas nowy transport). Jeśli logger wystartował z **zerową** liczbą transportów, nie istnieje strumień rozsyłający, więc późniejsze wywołanie `addTransport()` doda transport do kolekcji (i jego `flush()` nadal się wykona), ale jego `write()` nie otrzyma rekordów. W razie wątpliwości dodawaj transporty od razu przy inicjalizacji.

## Wbudowany transport {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Jedyny wbudowany przykładowy transport. Jego konstruktor przyjmuje **opcjonalny** parametr `ILogger` (pozycyjny — nie ma obiektu opcji ani opcji `pretty`/`stderr`/`filter`), a `write(log)` przekazuje wywołanie do `logger?.info({ log }, 'Console transport log')`. Bez przekazanego loggera nie wykonuje żadnej operacji. (Źródło: `ConsoleTransport` w `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Jest to raczej implementacja referencyjna niż produkcyjne ujście — do standardowego wyjścia w ogóle nie potrzebujesz transportu (domyślnym wyjściem jest stdout, a `destinations` obsługuje dodatkowe surowe strumienie). Nie ma tu **`FileTransport`** ani wbudowanej rotacji plików: użyj `destinations` ze strumieniem rotującym lub (co jest częstym wyborem produkcyjnym) zapisuj JSON na stdout i pozwól agentowi po stronie systemu operacyjnego zająć się plikami oraz rotacją.

## `destinations` vs `transports`: czego użyć {#destinations-vs-transports-which-to-use}

Oba mechanizmy rozsyłają rekordy na zewnątrz; różnią się tym, co otrzymują i jak działają:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Co otrzymuje | surowy zserializowany fragment JSON (`Buffer`) | sparsowany **obiekt** rekordu |
| Podpięcie | gałąź Pino `multistream` | strumień rozsyłający → `write(record)` |
| Harmonogramowanie | `multistream` Pino opakowany w `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, limit 1 MiB, timeout potwierdzenia 30 s) | Odroczone makrozdarzenie z timeoutem potwierdzenia 5 s i odrzucaniem podczas przetwarzania/backoffu |
| Obsługa błędów | Izolowana przez `LogSinkGuard` (nigdy nie wchodzi w stan błędu `Writable`; śledzona w `getSinkHealth()`) | Izolowana przez blok try/catch dla każdego transportu (śledzona w `getSinkHealth()`) |
| Cykl życia | `flushSync()` przy wyjściu (asynchroniczny stdout) + potwierdzane przez `LoggerService.flush()` (rzuca `AggregateError` przy odrzuceniach/błędach) | `flush()` oczekiwane przez `LoggerService.flush()` (rzuca `AggregateError` przy odrzuceniach/błędach) |
| Dynamiczne dodawanie | nie dotyczy (ustawiane w `forRoot`) | `addTransport()` działa **wtedy i tylko wtedy, gdy** przy inicjalizacji jest ≥1 transport |
| Najlepsze do | wysokowydajnych ujść surowych bajtów (pliki, gniazda sieciowe) | ujść strukturalnych wymagających sparsowanego obiektu + izolacji błędów |

Ogólna zasada: sięgnij po **`destinations`**, gdy potrzebujesz surowych bajtów JSON w strumieniu (rotacja plików, gniazdo sieciowe, agent systemowy); wybierz **`transports`**, gdy potrzebujesz sparsowanego obiektu rekordu, izolacji dostarczania od gorącej ścieżki oraz sąsiednich ujść lub hooka cyklu życia `flush()`.

## Antywzorce {#anti-patterns}

- **Dodawanie pierwszego transportu po inicjalizacji.** Przy zerowej liczbie transportów w `forRoot` nie istnieje strumień rozsyłający, więc późniejsze wywołanie `addTransport()` nie dostarczy danych do `write()`. Dodaj co najmniej jeden transport od razu na starcie.
- **Ciężka praca synchroniczna w `write()`.** Dostarczanie odbywa się poza gorącą ścieżką, ale blokujący transport i tak zablokuje pętlę zdarzeń podczas swojego makrozdarzenia. Grupuj i wysyłaj dane asynchronicznie (zobacz `flush()`).
- **Synchroniczne zapisy do pliku w strumieniu `destinations`.** Blokują pętlę zdarzeń. Wybierz strumień asynchroniczny w połączeniu z systemowym agentem zbierającym logi.
- **Zapisywanie ustrukturyzowanych rekordów jako zwykłego tekstu.** Ujście wykonujące `String(log)` niweczy zalety logowania strukturalnego. Zachowuj format JSON / obiekt w nienaruszonej postaci.
- **Poleganie na wbudowanym `FileTransport` / rotacji.** Nie ma takiego komponentu. Użyj `destinations` ze strumieniem obsługującym rotację albo kieruj logi przez stdout.
