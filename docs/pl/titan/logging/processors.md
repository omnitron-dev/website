---
sidebar_position: 3
id: "pl/titan/logging/processors"
slug: "/pl/docs/titan/logging/processors"
title: "Procesory logów"
description: "Potok ILogProcessor (transformacja / odrzucanie, dziedziczenie przez loggery potomne) oraz jego relacja do natywnej opcji redact w Pino."
locale: "pl"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Procesory logów {#log-processors}

Przeczytaj to najpierw: **procesory tworzą funkcyjny potok na gorącej ścieżce (hot-path).**
Każdy zarejestrowany `ILogProcessor` wykonuje się dla każdej linii logu — za
pośrednictwem hooka `logMethod` w Pino, który jest dziedziczony zarówno przez
logger główny, **jak i** wszystkie loggery potomne. Każdy procesor albo
**transformuje** rekord (zwraca zmodyfikowany obiekt), albo całkowicie
**odrzuca** log (zwraca `null`/`undefined`). Redagowanie wrażliwych danych ma
dwie działające ścieżki: natywną opcję `redact` w Pino (zalecaną przy prostym
redagowaniu ścieżek) oraz `RedactionProcessor` (do dowolnej logiki transformacji
lub odrzucania).

## Jak działa potok {#how-the-pipeline-runs}

`LoggerService` instaluje potok jako hook `logMethod` w Pino podczas budowania
loggera głównego (hook `logMethod` w `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Ponieważ hook znajduje się
na loggerze głównym, **każdy logger potomny go dziedziczy** — procesory działają
wszędzie, a nie tylko w loggerze głównym.

Dla każdego wywołania logowania serwis buduje rekord widoczny dla procesorów,
uruchamia każdy procesor po kolei, a następnie albo odrzuca log, albo przekazuje
(ewentualnie przekształcone) pola z powrotem do Pino
(`LoggerService.runProcessors`). Kształt rekordu jest następujący:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Po przejściu przez potok pola `level`/`time`/`msg` są usuwane przed właściwym
wywołaniem, ponieważ są **zarządzane przez Pino** — Pino emituje ponownie
własne wartości (w `runProcessors`). Obiekt `Error` najwyższego poziomu jest
zachowywany jako oryginalny obiekt, dzięki czemu nadal działa natywny serializator
błędów Pino (również w `runProcessors`).

**Szybka ścieżka.** Gdy nie ma żadnych procesorów, hook sprowadza się do
pojedynczego sprawdzenia długości tablicy i przekazania wywołania dalej (wczesny
zwrot przy `processors.length === 0` w hooku), więc w typowym przypadku
zachowujesz natywny narzut Pino — bez żadnych dodatkowych kosztów.

**Dynamiczne dodawanie procesorów.** Lista procesorów jest odczytywana **przez
referencję przy każdym logu**, więc wywołanie `LoggerService.addProcessor()` po
inicjalizacji zaczyna działać już od następnej linii logu
(`LoggerService.addProcessor`, przy czym lista jest odczytywana wewnątrz
`runProcessors`). Procesory można też skonfigurować na starcie poprzez
`LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## Interfejs `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Procesor składa się z pojedynczej metody `process(log)`, która zwraca
przekształcony obiekt logu albo `null`/`undefined`, aby odrzucić rekord
(interfejs `ILogProcessor` w `logger.types.ts`). Procesory uruchamiają się
w kolejności dodania; pierwszy, który zwróci `null`/`undefined`, przerywa dalsze
przetwarzanie i nic nie emituje (`runProcessors`).

## Redagowanie danych {#redaction}

Redagowanie ma dwie działające ścieżki — wybierz odpowiednią do swoich potrzeb:

- **Opcja `redact` (zalecana do prostego redagowania ścieżek).** Własne
  redagowanie Pino, konfigurowane w opcjach modułu, działa wewnątrz serializacji
  Pino na gorącej ścieżce. Jest zoptymalizowane pod kątem Pino oraz obsługuje
  symbole wieloznaczne `*` i notację nawiasową. Szczegóły poniżej.
- **Procesor (do dowolnej logiki transformacji/odrzucania).** Użyj potoku
  `ILogProcessor`, gdy potrzebujesz redagowania warunkowego, logiki obejmującej
  wiele pól, wartości obliczanych albo odrzucania logów. Dołączony
  `RedactionProcessor` (opisany poniżej) pokrywa prosty przypadek.

### `redact` (natywna funkcja Pino) {#redact-pino-native}

Ustaw opcję modułu `redact`. `LoggerService` przekazuje ją bezpośrednio do
Pino podczas budowania loggera głównego (`redact` w `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Jest to własny mechanizm redagowania Pino, dlatego:

- Wykorzystuje **składnię ścieżek Pino**, w tym symbole wieloznaczne `*` oraz
  notację nawiasową (`headers["x-api-key"]`).
- Dopasowane wartości są domyślnie zastępowane ciągiem `[Redacted]`. W
  `ILoggerModuleOptions` opcja `redact` ma typ `string[]` — użyj własnego
  `ILogProcessor`, jeśli potrzebujesz niestandardowego maskowania lub usuwania
  kluczy (przekazanie obiektowej formy Pino `{ paths, censor, remove }` wymaga
  jawnego rzutowania typu).
- Działa wewnątrz serializacji Pino, bezpośrednio na gorącej ścieżce, dla
  każdej linii logu — wliczając loggery potomne.

Listę można też dostarczyć przez `ConfigService` pod kluczem `logger.redact`,
który `LoggerService` odczytuje podczas startu (w
`LoggerService.getConfiguration`). **Konfiguruj listę osobno dla każdej
aplikacji** — Titan domyślnie nie redaguje niczego
(`redact: config.redact || []` w `LoggerService.initialize`), ponieważ to, co
uznaje się za dane wrażliwe, zależy od konkretnego projektu.

> **Redagowanie to ochrona warstwowa (defence-in-depth), a nie podstawowy
> mechanizm kontroli.** Wyłapuje pole, które przedostało się przypadkiem; nie
> jest przyzwoleniem na logowanie sekretów. Przede wszystkim nigdy nie przekazuj
> danych uwierzytelniających do wywołania logowania.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` jest eksportowany i implementuje interfejs `ILogProcessor`.
Jego konstruktor przyjmuje **pozycyjny** parametr `string[]` ze ścieżkami
rozdzielonymi kropkami (nie obiekt opcji), a metoda `process()` przechodzi przez
każdą ścieżkę i zastępuje dopasowany liść dosłownym ciągiem `'[REDACTED]'`.
Ścieżki składają się wyłącznie z dosłownych segmentów rozdzielonych kropkami —
ta klasa **nie obsługuje symboli wieloznacznych `*`** (źródło:
`RedactionProcessor` w `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Przekazany do `forRoot({ processors })`, procesor ten **naprawdę** redaguje Twoje
logi — działa na gorącej ścieżce tak jak każdy inny procesor. Przy zwykłym
redagowaniu ścieżek preferuj opcję `redact` w Pino (jest zoptymalizowana pod
kątem Pino i obsługuje symbole wieloznaczne oraz niestandardowe maskowanie); po
procesor sięgaj wtedy, gdy potrzebujesz dodatkowych możliwości potoku
procesorów (logiki warunkowej, odrzucania logów).

## Inne mechanizmy kształtowania logów {#other-shaping-mechanisms}

- **Aby wzbogacić** każdą linię o statyczne pola, możesz również użyć `base`
  (`forRoot({ base: { region, version } })`) lub `setContext(...)`, które
  trafiają bezpośrednio do powiązań (bindings) Pino — to rozwiązanie wymaga
  mniej kodu niż procesor, gdy pole ma stałą wartość.
- **Aby dodać kontekst dla pojedynczego żądania** (identyfikator śledzenia,
  identyfikator użytkownika), utwórz **logger potomny** — zobacz
  [Loggery potomne](./child-loggers.md). To idiomatyczny sposób dołączania pól
  o zasięgu lokalnym.
- **Aby filtrować po poziomie**, ustaw poziom logowania (`forRoot({ level })`
  lub `setLevel`); Pino odrzuca rekordy poniżej progu jeszcze przed serializacją
  — to tańsze niż procesor odrzucający logi przy samym odcięciu poziomu.

## Czytelny format wyjścia {#pretty-output}

Czytelne dla człowieka formatowanie w środowisku deweloperskim leży po stronie
Pino, a nie procesorów. Zobacz [Przegląd logowania](./overview.md), aby
dowiedzieć się, jak moduł obsługuje czytelne wypisywanie (za pomocą
pino-pretty) oraz jak wybierany jest tryb JSON względem formatu czytelnego.

## Antywzorce {#anti-patterns}

- **Procesor odrzucający logi tam, gdzie wystarczy odcięcie poziomu.** Aby
  wyciszyć cały poziom, ustaw `level` — Pino odrzuca rekordy poniżej progu
  przed serializacją, co jest tańsze niż uruchamianie procesora zwracającego
  `null`.
- **Ciężkie operacje w `process()`.** Metoda ta wykonuje się dla każdej linii
  logu (po filtrze poziomu). Utrzymuj ją lekką; kosztowne wysyłanie logów
  przenieś do [transportu](./transports.md), który działa poza gorącą ścieżką.
- **Redagowanie jako jedyna ochrona prywatności.** To tylko warstwa obrony
  w głąb. Przede wszystkim w ogóle nie loguj sekretów.
- **Procesor do stałego pola.** Statyczna wartość należy do `base` lub
  `setContext`; wartość specyficzna dla zakresu należy do loggera potomnego,
  a nie do globalnej transformacji.
