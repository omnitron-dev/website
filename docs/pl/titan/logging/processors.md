---
sidebar_position: 3
id: "pl/titan/logging/processors"
slug: "/pl/docs/titan/logging/processors"
title: "Procesory logów"
description: "Potok ILogProcessor (transformacja / odrzucanie, dziedziczenie przez loggery potomne) oraz jego relacja do natywnej opcji redact w Pino."
locale: "pl"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Procesory logów {#log-processors}

Przeczytaj to najpierw: **procesory tworzą funkcyjny potok na gorącej ścieżce.**
Każdy zarejestrowany `ILogProcessor` uruchamia się przy każdej linii logu — poprzez
hook `logMethod` w Pino, który jest dziedziczony przez główny logger **oraz**
wszystkie loggery potomne. Każdy procesor albo **transformuje** rekord
(zwraca zmodyfikowany obiekt), albo całkowicie **odrzuca** log (zwraca
`null`/`undefined`). Redakcja danych ma dwie działające ścieżki: natywną opcję
`redact` w Pino (zalecaną do prostej redakcji według ścieżek) oraz
`RedactionProcessor` (do dowolnej logiki transformacji lub odrzucania).

## Jak działa potok {#how-the-pipeline-runs}

`LoggerService` instaluje potok jako hook `logMethod` w Pino podczas
budowania głównego loggera
(hook `logMethod` w `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Ponieważ
hook rezyduje w głównym loggerze, **dziedziczy go każdy logger potomny** —
procesory działają wszędzie, nie tylko w loggerze głównym.

Dla każdego wywołania logowania usługa buduje rekord widoczny dla procesorów,
uruchamia każdy procesor po kolei, a następnie albo odrzuca log, albo przekazuje
(ewentualnie przetransformowane) pola z powrotem do Pino
(`LoggerService.runProcessors`). Kształt rekordu wygląda następująco:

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

Po przejściu przez potok pola `level`/`time`/`msg` są usuwane przed wywołaniem,
ponieważ są **zarządzane przez pino** — pino ponownie emituje własne wartości
(w `runProcessors`). Obiekt `Error` na najwyższym poziomie jest zachowywany jako
oryginalny obiekt, dzięki czemu nadal działa natywny serializator błędów Pino
(również w `runProcessors`).

**Szybka ścieżka.** Gdy żaden procesor nie jest zarejestrowany, hook sprowadza się do pojedynczego
sprawdzenia długości tablicy i przekazania dalej (wczesny powrót `processors.length === 0` w hooku), więc w
typowym przypadku zachowany jest natywny narzut Pino — bez żadnych dodatkowych kosztów.

**Dynamiczna rejestracja.** Lista procesorów jest odczytywana **przez referencję przy
każdym logu**, więc wywołanie `LoggerService.addProcessor()` po inicjalizacji zaczyna działać
od następnej linii logu (`LoggerService.addProcessor`, z listą odczytywaną wewnątrz
`runProcessors`). Możesz je również zarejestrować podczas uruchamiania poprzez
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

Procesor to pojedyncza metoda `process(log)`, która zwraca
przetransformowany obiekt logu albo `null`/`undefined`, aby odrzucić rekord
(interfejs `ILogProcessor` w `logger.types.ts`). Procesory uruchamiają się w kolejności rejestracji;
pierwszy, który zwróci `null`/`undefined`, przerywa dalsze przetwarzanie i
nic nie emituje (`runProcessors`).

## Redakcja {#redaction}

Redakcja ma dwie działające ścieżki — wybierz odpowiednią do swoich potrzeb:

- **Opcja `redact` (zalecana do prostej redakcji według ścieżek).** Własny mechanizm
  redakcji Pino, konfigurowany w opcjach modułu, działa wewnątrz serializacji Pino
  na gorącej ścieżce. Jest zoptymalizowany pod kątem pino i obsługuje
  symbole wieloznaczne `*` oraz notację nawiasową. Zobacz poniżej.
- **Procesor (do dowolnej logiki transformacji lub odrzucania).** Użyj potoku
  `ILogProcessor`, gdy potrzebujesz warunkowej redakcji,
  logiki obejmującej wiele pól, wartości obliczanych lub odrzucania logów. Wbudowany
  `RedactionProcessor` (poniżej) to najprostszy przypadek.

### `redact` (natywnie w Pino) {#redact-pino-native}

Ustaw opcję modułu `redact`. `LoggerService` przekazuje ją bezpośrednio do
Pino podczas budowania głównego loggera (`redact` w `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

To własny mechanizm redakcji Pino, więc:

- Używa **składni ścieżek Pino**, w tym symboli wieloznacznych `*` oraz notacji
  nawiasowej (`headers["x-api-key"]`).
- Dopasowane wartości są domyślnie zastępowane ciągiem `[Redacted]`; Pino obsługuje też
  cenzurowanie własną wartością lub całkowite usuwanie kluczy poprzez
  formę obiektową (`{ paths, censor, remove }`).
- Działa wewnątrz serializacji Pino, na właściwej gorącej ścieżce, dla
  każdej linii logu — włącznie z loggerami potomnymi.

Listę możesz także dostarczyć przez `ConfigService` pod kluczem
`logger.redact`, który `LoggerService` odczytuje przy starcie
(w `LoggerService.getConfiguration`). **Ustaw listę osobno dla każdej aplikacji** — Titan domyślnie
nie redaguje niczego (`redact: config.redact || []` w
`LoggerService.initialize`), ponieważ to, co uznaje się za dane wrażliwe,
zależy od konkretnego projektu.

> **Redakcja to mechanizm obrony w głąb, a nie podstawowe zabezpieczenie.** Wyłapuje
> pole, które przypadkiem się przedostało; nie jest przyzwoleniem na logowanie sekretów.
> Przede wszystkim nie przekazuj poświadczeń do wywołań logowania.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` jest eksportowany i implementuje `ILogProcessor`. Jego
konstruktor przyjmuje **pozycyjnie** `string[]` ze ścieżkami rozdzielonymi kropkami (a nie
obiekt opcji), a `process()` przechodzi przez każdą ścieżkę i zastępuje
dopasowany liść dosłownym ciągiem `'[REDACTED]'`. Ścieżki składają się wyłącznie z dosłownych
segmentów oddzielonych kropkami — **ta klasa nie obsługuje symboli wieloznacznych `*`**
(źródło: `RedactionProcessor` w `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Zarejestrowany przez `forRoot({ processors })`, **rzeczywiście** redaguje Twoje logi —
działa na gorącej ścieżce jak każdy inny procesor. Do zwykłej redakcji według ścieżek
preferuj opcję `redact` z Pino (jest zoptymalizowana pod kątem pino i obsługuje
symbole wieloznaczne oraz własne cenzurowanie); po procesor sięgnij wtedy, gdy potrzebujesz
dodatkowych możliwości potoku procesorów (logiki warunkowej, odrzucania rekordów).

## Inne mechanizmy kształtowania logów {#other-shaping-mechanisms}

- **Aby wzbogacić** każdą linię statycznymi polami, możesz również użyć `base`
  (`forRoot({ base: { region, version } })`) albo `setContext(...)` —
  oba trafiają do powiązań Pino i wymagają mniej kodu niż
  procesor, gdy pole jest stałe.
- **Aby dodać kontekst dla konkretnego żądania** (ID śledzenia, ID użytkownika), powiąż **logger
  potomny** — zobacz [Loggery potomne](./child-loggers.md). To
  idiomatyczny sposób dołączania pól powiązanych z danym zakresem.
- **Aby filtrować według poziomu**, ustaw poziom (`forRoot({ level })` lub
  `setLevel`); Pino odrzuca rekordy poniżej progu przed serializacją —
  to tańsze rozwiązanie niż procesor odrzucający przy zwykłym odcinaniu poziomów.

## Czytelne wyjście {#pretty-output}

Czytelne dla człowieka wyjście w środowisku deweloperskim to odpowiedzialność Pino, a nie procesorów. Zobacz
[Przegląd logowania](./overview.md), aby dowiedzieć się, jak moduł obsługuje pretty-printing
(przez pino-pretty) i jak wybierany jest format JSON albo pretty.

## Antywzorce {#anti-patterns}

- **Procesor odrzucający tam, gdzie wystarczy odcięcie poziomem.** Aby wyciszyć
  cały poziom, ustaw `level` — Pino odrzuca rekordy poniżej progu przed
  serializacją, co jest tańsze niż uruchamianie procesora zwracającego `null`.
- **Ciężka praca w `process()`.** Metoda ta uruchamia się przy każdej linii logu (po
  filtrze poziomu). Utrzymuj ją lekką; kosztowne wysyłanie logów przenieś do
  [transportu](./transports.md), który działa poza gorącą ścieżką.
- **Redakcja jako jedyna ochrona prywatności.** To tylko warstwa obrony w głąb.
  Od samego początku nie loguj sekretów.
- **Procesor dla stałego pola.** Statyczna wartość należy do
  `base` lub `setContext`; wartość przypisana do zakresu należy do loggera potomnego,
  a nie do globalnej transformacji.
