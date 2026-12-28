---
sidebar_position: 4
id: "pl/titan/logging/child-loggers"
slug: "/pl/docs/titan/logging/child-loggers"
title: "Loggery potomne"
description: "Wiązanie kontekstu z instancją loggera — serwisu, żądania i śledzenia."
locale: "pl"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Loggery potomne {#child-loggers}

Logger potomny (child logger) to logger z powiązanym dodatkowym kontekstem.
Każdy wpis logu zapisany za jego pośrednictwem automatycznie zawiera powiązane pola.

To właściwy sposób na dodawanie pól specyficznych dla wywołania lub żądania
bez powtarzania ich w każdym miejscu logowania.

## Tworzenie loggera potomnego {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Logger potomny zachowuje powiązane pola na stałe. Przekazuj go dalej do funkcji
pomocniczych, innych serwisów i obsługiwaczy kolejek — każdy wpis logu zapisany
przez niego będzie zawierał ten sam kontekst.

## Wiązanie na poziomie serwisu {#per-service-binding-automatic}

Wstrzyknij `ILogger` za pomocą `LOGGER_TOKEN` (nie `LoggerService`, który jest
fabryką `ILoggerModule` udostępniającą `create`, `child`, `setLevel` oraz
`logger`) i powiąż logger potomny serwisu raz w konstruktorze — nie ma tu
automatycznego wiązania nazwy klasy:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Wiązanie na poziomie wywołania przez kontekst wywołania i śledzenia {#per-call-binding-via-context}

Wewnątrz dowolnego handlera Netron `@Public()` odczytaj aktywny kontekst
wywołania z `getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) oraz
aktywny span z `currentTrace()` (`@omnitron-dev/titan/tracing`), aby utworzyć
logger potomny dla danego żądania:

| Pole            | Źródło                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Przekraczanie granic asynchronicznych {#across-async-boundaries}

Loggery potomne przekraczają granice zadań asynchronicznych działających w tle
poprzez *przekazanie referencji*. Jeśli uruchamiasz zadanie w tle poza cyklem
życia żądania, przechwyć powiązany logger potomny i przekaż go do środka:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

W przypadku łańcuchów wywołań wyglądających synchronicznie w ramach jednego
żądania, `currentTrace()` oraz `getCurrentInvocationContext()` propagują się
automatycznie za pośrednictwem `AsyncLocalStorage`.

## Nie loguj za pomocą niepowiązanego loggera głównego {#dont-pass-the-parent-logger}

Częstym błędem jest logowanie bezpośrednio na głównym `ILogger` bez powiązania
pól serwisu lub żądania — wynikowe wpisy nie zawierają wtedy `service`,
`requestId` ani `userId`, co spowalnia analizę incydentów. Powiąż logger potomny
serwisu w konstruktorze, a w punkcie wejścia utwórz z niego logger potomny
żądania za pomocą `getCurrentInvocationContext()` i `currentTrace()`.

## Wydajność {#performance}

Tworzenie loggera potomnego jest tanie (to płytka kopia pól powiązanych
z rodzicem). Koszt logowania przez logger potomny jest taki sam jak przez
logger nadrzędny.

Typowy wzorzec w ciasnych pętlach:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Logger potomny tworzony jest raz; każde logowanie ma standardowy koszt.

## Antywzorce {#anti-patterns}

- **Odtwarzanie tego samego statycznego loggera potomnego przy każdym wywołaniu.**
  Powiąż `this.log = logger.child({ service: 'X' })` raz w konstruktorze,
  zamiast tworzyć go na nowo przy każdym wywołaniu metody.
- **Mutowanie powiązanych pól po utworzeniu powiązania.** Pola loggerów
  potomnych są zamrażane w momencie utworzenia. Aby zmienić kontekst, utwórz
  nowy logger potomny.
- **Logowanie przez `console.log`.** Omija framework — brak kontekstu, brak
  poziomu logowania i brak routingu transportów. Zawsze używaj wstrzykniętego
  loggera.

→ Powrót do [Przegląd logowania](./overview.md).
