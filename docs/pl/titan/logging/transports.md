---
sidebar_position: 2
id: "pl/titan/logging/transports"
slug: "/pl/docs/titan/logging/transports"
title: "Transporty logów"
description: "Dokąd trafiają rekordy logów — asynchroniczne wyjście stdout, dodatkowe strumienie docelowe oraz asynchroniczny odbiornik ITransport."
locale: "pl"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Transporty logów {#log-transports}

Loggerem frameworka Titan jest Pino. Każda linia logu trafia na stdout (asynchronicznie lub przez `multistream`, gdy skonfigurowano dodatkowe ujścia). Oprócz tego masz do dyspozycji **dwa** sposoby rozsyłania rekordów w inne miejsca:

- **`destinations`** — surowe strumienie Pino. Każdy z nich otrzymuje zserializowaną linię JSON jako `Buffer`/fragment (chunk) i jest podpinany bezpośrednio do `multistream` w Pino.
- **`transports`** (`ITransport`) — obiekty, których metoda `write(log)` otrzymuje każdy **w pełni zserializowany rekord sparsowany z powrotem do obiektu**, dostarczany **poza** gorącą ścieżką Pino i **odizolowany** w bloku try/catch. Metoda `flush()` jest oczekiwana (`await`) przez `LoggerService.flush()`.

Oba mechanizmy są w pełni funkcjonalne. Na tej stronie omówimy ścieżkę zapisu, następnie `destinations`, potem `transports`, a na koniec to, kiedy warto użyć każdego z nich.

## Rzeczywista ścieżka zapisu: asynchroniczne strumienie Pino {#the-real-write-path-async-pino-streams}

Gdy moduł startuje (`LoggerModule.forRoot(...)`), `LoggerService` buduje główny logger Pino w jednym z poniższych wariantów:

- **Brak `destinations`, brak `transports`, wyjście JSON** — Pino zapisuje do **asynchronicznego strumienia docelowego stdout** (`pino.destination({ dest: 1, sync: false })`). Wywołania logowania nie blokują pętli zdarzeń na wywołaniu systemowym `write()`. Jest to ustawienie domyślne dla niemal każdej aplikacji produkcyjnej.
- **Czytelny format wyjścia (pretty), brak dodatkowych ujść** — Pino zapisuje przez strumień `pino-pretty` bezpośrednio na stdout (zobacz [Format wyjścia](./overview.md)).
- **Skonfigurowane `destinations` i/lub `transports`** — Pino zapisuje przez `multistream` do strumienia stdout **oraz** każdego strumienia `destinations`, **a także** (gdy zarejestrowano jakikolwiek transport) do pojedynczego strumienia rozsyłającego, który zasila odbiorniki `ITransport`. Każdy strumień `destinations` dostarczony przez użytkownika jest opakowywany w asynchroniczny przekierownik, dzięki czemu wolny lub w pełni synchroniczny konsument nie zablokuje gorącej ścieżki Pino ani sąsiednich strumieni.

Źródło: gałąź wyboru strumienia w `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) oraz funkcja `wrapAsyncStream` w tym samym pliku.

### Rozsyłanie do dodatkowych strumieni za pomocą `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` to niskopoziomowy sposób oparty na surowych strumieniach, pozwalający wysyłać te same linie logów JSON poza stdout — do pliku, gniazda (socketu) lub drugiego ujścia. Każdy wpis to surowy `WritableStream` albo obiekt `{ stream, level }`, otrzymujący sformatowany przez Pino JSON jako fragment:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Strumień stdout jest zawsze dołączany jako pierwszy; Twoje wpisy są dodawane równolegle z nim. W przypadku zapisu do plików użyj `pino.destination()` lub `fs.createWriteStream()`. Opcja ta jest otypowana w `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` w `logger.types.ts`).

### Asynchroniczny stdout i zamykanie aplikacji {#async-stdout-and-shutdown}

Gdy stdout działa jako asynchroniczny strumień docelowy, zbuforowane linie mogą zostać utracone w razie nagłego zabicia procesu. Aby odzyskać tyle danych, ile to możliwe podczas czystego zamknięcia, `LoggerService` instaluje globalny dla procesu hook opróżniania bufora na zdarzeniach `beforeExit`, `SIGTERM` oraz `SIGINT`, który wywołuje `flushSync()` na każdym zarejestrowanym asynchronicznym strumieniu docelowym (`LoggerService.installFlushOnExit`). Sygnał `SIGKILL` nadal powoduje utratę nieopróżnionych danych — w przestrzeni użytkownika nie da się temu zapobiec.

Hook opróżniania jest instalowany **raz na proces** i śledzi strumień docelowy każdej instancji `LoggerService` we wspólnym zbiorze `Set`, dzięki czemu wielokrotne inicjalizacje (testy, hot-reload) ani nie pomijają opróżniania, ani nie wykonują go podwójnie.

## Interfejs `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Wymagane są wyłącznie pola `name` oraz `write`; metoda `flush` jest opcjonalna. Nie ma metody `dispose()`, hooka `filter` ani opcji `bufferSize`/`flushEveryMs`. (Definicja: interfejs `ITransport` w `logger.types.ts`.)

### Jak wywoływana jest metoda `write()` {#how-write-is-driven}

Metoda `write()` zarejestrowanego transportu **jest wywoływana dla każdej linii logu** z zachowaniem następujących gwarancji (`LoggerService.createTransportFanout`):

- **Otrzymuje w pełni zserializowany rekord, sparsowany z powrotem do obiektu.**
  Strumień rozsyłający znajduje się w `multistream` Pino, więc dostaje dokładnie to, co emituje Pino — JSON, który usługa parsuje przez `JSON.parse` przed wywołaniem `write(record)`. (Jeśli linia z jakiegoś powodu nie jest poprawnym JSON-em, przekazywany jest surowy ciąg znaków).
- **Po przetworzeniu i po filtrowaniu poziomów.** Rekordy trafiają tutaj już po przekształceniu lub odrzuceniu przez [potok procesorów](./processors.md) i dotyczą wyłącznie logów, które przeszły filtr poziomu.
- **Poza gorącą ścieżką.** Dostarczenie jest odraczane o jeden makrotakt (`setImmediate`), dzięki czemu wolne lub synchroniczne wywołanie `transport.write` nigdy nie zablokuje gorącej ścieżki Pino (`setImmediate` w `createTransportFanout`).
- **Izolacja błędów.** Każdy transport działa we własnym bloku try/catch, a odrzucone obietnice (rejected promises) są wyciszane — transport rzucający wyjątek lub zwracający odrzuconą obietnicę nigdy nie przerwie logowania ani nie wpłynie na sąsiednie transporty (indywidualny try/catch dla każdego transportu w `createTransportFanout`).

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

Metoda `LoggerService.flush()` oczekuje na wykonanie `flush()` we wszystkich skonfigurowanych transportach, które ją definiują (`LoggerService.flush`). Wywołaj ją przy zamykaniu aplikacji, aby opróżnić bufory transportów.

### Zastrzeżenie: konfiguruj transporty w `forRoot` {#caveat-configure-transports-at-forroot}

Strumień rozsyłający, który zasila transporty, jest tworzony **podczas inicjalizacji** i wyłącznie wtedy, gdy w tym momencie zarejestrowano co najmniej jeden transport — podpina go gałąź `multistream` (gałąź multistream w `LoggerService.initialize`).
Konsekwencje:

- **Konfiguruj transporty w `forRoot`** (lub przez konstruktor), aby mieć gwarancję dostarczania logów. Bieżąca lista `this.transports` jest odczytywana przy każdym zapisie, więc wszystkie transporty dodane przy inicjalizacji otrzymują rekordy.
- **`addTransport()` po inicjalizacji** jest honorowane **tylko wtedy, gdy logger został zainicjalizowany z co najmniej jednym transportem** (to właśnie wtedy powstał strumień rozsyłający; odczytywana przez niego bieżąca lista uwzględni wtedy nowy transport). Jeśli logger wystartował z **zerową** liczbą transportów, nie istnieje żaden strumień rozsyłający, więc późniejsze wywołanie `addTransport()` co prawda dopisze transport do listy (i jego metoda `flush()` nadal będzie uruchamiana), ale jego `write()` nie otrzyma żadnych rekordów. W razie wątpliwości rejestruj transporty z góry.

## Wbudowany transport {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Jedyny dołączony przykładowy transport. Jego konstruktor przyjmuje **opcjonalny** argument `ILogger` (pozycyjnie — nie ma obiektu opcji ani parametrów `pretty`/`stderr`/`filter`), a metoda `write(log)` przekazuje rekord do `logger?.info({ log }, 'Console transport log')`. Bez przekazanego loggera nie wykonuje żadnej operacji. (Źródło: `ConsoleTransport` w `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Jest to raczej implementacja referencyjna niż produkcyjne ujście logów — do standardowego wyjścia w ogóle nie potrzebujesz transportu (domyślnym wyjściem jest stdout, a dodatkowe surowe strumienie obsługuje `destinations`). Nie ma **żadnego `FileTransport`** ani wbudowanej rotacji plików: użyj `destinations` ze strumieniem rotującym lub (co jest częstym wyborem na produkcji) zapisuj JSON na stdout i pozwól, aby obsługą plików oraz rotacją zajął się agent zbierający logi na poziomie systemu operacyjnego.

## `destinations` kontra `transports`: czego użyć {#destinations-vs-transports-which-to-use}

Oba rozwiązania rozsyłają rekordy; różnią się tym, co otrzymują i jak działają:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Otrzymywane dane | surowy zserializowany fragment JSON (`Buffer`) | sparsowany **obiekt** rekordu |
| Podpięcie | gałąź `multistream` w Pino | strumień rozsyłający → `write(record)` |
| Harmonogramowanie | multistream Pino (strumienie użytkownika opakowane asynchronicznie) | zawsze odroczone o jeden makrotakt |
| Obsługa błędów | rzucające `_write` objawia się jako błąd strumienia | odizolowany blok try/catch dla każdego transportu |
| Cykl życia | `flushSync()` przy wyjściu (tylko asynchroniczny stdout) | `flush()` oczekiwane przez `LoggerService.flush()` |
| Dynamiczne dodawanie | nie dotyczy (ustawiane w `forRoot`) | `addTransport()` działa **wtedy i tylko wtedy, gdy** przy inicjalizacji podano ≥1 transport |
| Najlepsze do | wysokowydajnych ujść surowych bajtów (pliki, gniazda) | ujść strukturalnych wymagających sparsowanego obiektu + izolacji błędów |

Praktyczna zasada: sięgnij po **`destinations`**, gdy potrzebujesz surowych bajtów JSON w strumieniu (rotacja plików, gniazdo, agent systemowy); wybierz **`transports`**, gdy potrzebujesz sparsowanego obiektu rekordu, dostarczania odizolowanego od gorącej ścieżki i sąsiednich ujść lub hooka cyklu życia `flush()`.

## Antywzorce {#anti-patterns}

- **Dodawanie pierwszego transportu po inicjalizacji.** Przy zerowej liczbie transportów w `forRoot` nie powstaje żaden strumień rozsyłający, więc późniejsze wywołanie `addTransport()` nie dostarczy danych do `write()`. Zarejestruj co najmniej jeden transport z góry.
- **Ciężka praca synchroniczna w `write()`.** Dostarczanie odbywa się poza gorącą ścieżką, ale blokujący transport nadal zatrzymuje pętlę zdarzeń w ramach swojego makrotaktu. Grupuj rekordy w partie i wysyłaj je asynchronicznie (zobacz `flush()`).
- **Synchroniczne zapisy do pliku w strumieniu `destinations`.** Blokują one pętlę zdarzeń. Zamiast tego użyj strumienia asynchronicznego w połączeniu z agentem zbierającym logi na poziomie systemu operacyjnego.
- **Zapisywanie rekordów strukturalnych jako zwykły tekst.** Ujście wykonujące `String(log)` niweczy sens logowania strukturalnego. Zachowaj JSON / obiekt w nienaruszonej postaci.
- **Poleganie na wbudowanym `FileTransport` / rotacji.** Taki transport nie istnieje. Użyj `destinations` ze strumieniem rotującym lub zbieraj dane ze stdout.
