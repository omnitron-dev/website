---
sidebar_position: 4
id: "pl/titan/logging/child-loggers"
slug: "/pl/docs/titan/logging/child-loggers"
title: "Loggery potomne"
description: "Powiąż kontekst z instancją loggera — serwisem, żądaniem i śladem."
locale: "pl"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Loggery potomne {#child-loggers}

Logger potomny to logger z powiązanym dodatkowym kontekstem. Każdy wpis logu zapisany za jego pomocą automatycznie zawiera powiązane pola.

To właściwy sposób na dodawanie pól specyficznych dla wywołania lub żądania bez powtarzania ich w każdym miejscu logowania.

## Tworzenie loggera potomnego {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Logger potomny zachowuje powiązane pola na stałe. Przekazuj go w dół do funkcji pomocniczych, innych serwisów czy handlerów kolejek — każdy wpis logu zapisany za jego pośrednictwem będzie miał ten sam kontekst.

## Powiązanie per serwis (automatyczne) {#per-service-binding-automatic}

Każdy `LoggerService` wstrzyknięty do klasy `@Service` jest automatycznie loggerem potomnym powiązanym z `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Nie musisz tego konfigurować ręcznie — framework spina to automatycznie.

## Powiązanie per wywołanie przez kontekst {#per-call-binding-via-context}

W przypadku wywołań Netron w `NetronContext` dostępny jest logger o zakresie żądania. Jest on już powiązany z następującymi polami:

| Pole            | Źródło                                            |
| --------------- | ------------------------------------------------- |
| `service`       | Identyfikator serwisu                             |
| `method`        | Wywoływana metoda                                 |
| `traceId`       | Kontekst śledzenia (trace context)                |
| `spanId`        | Kontekst śledzenia (trace context)                |
| `requestId`     | Generowane dla każdego wywołania                  |
| `userId`        | Kontekst uwierzytelniania (jeśli uwierzytelniono) |

Użyj go za pomocą `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Każdy wpis logu z tej metody zawiera kontekst żądania — bez ręcznego przekazywania.

## Przekraczanie granic asynchronicznych {#across-async-boundaries}

Loggery potomne przekraczają granice asynchroniczne poprzez *przekazanie referencji*. Nie propagują się automatycznie przez `AsyncLocalStorage` (w przeciwieństwie do kontekstu śledzenia). Jeśli uruchamiasz zadanie w tle, przekaż mu logger:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Do propagacji przez głębokie łańcuchy wywołań, gdzie przekazywanie referencji jest niewygodne, użyj integracji ze śledzeniem — wpisy logów automatycznie zawierają `traceId` i `spanId` z aktywnego kontekstu śledzenia.

## Nie przekazuj loggera nadrzędnego {#dont-pass-the-parent-logger}

Częsty błąd:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Zamiast tego wstrzyknij `@Context()` i użyj `ctx.logger`. Nadrzędny `this.logger` nie zawiera kontekstu wywołania.

## Wydajność {#performance}

Tworzenie loggera potomnego jest tanie (to płytka kopia powiązanych pól loggera nadrzędnego). Logowanie przez logger potomny ma taki sam koszt jak logowanie przez logger nadrzędny.

Częsty wzorzec w ciasnych pętlach:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Logger potomny jest tworzony raz; każdy pojedynczy zapis logu ma standardowy koszt.

## Antywzorce {#anti-patterns}

- **Odtwarzanie tego samego loggera potomnego przy każdym wywołaniu.** Jeśli zauważysz, że wszędzie piszesz `this.logger.child({ service: 'X' })`, pamiętaj, że `@Context()` zapewnia to od razu.
- **Mutowanie powiązanych pól po ich przypisaniu.** Pola loggera potomnego są zamrażane w momencie utworzenia. Aby zmienić kontekst, utwórz nowy logger potomny.
- **Logowanie za pomocą `console.log`.** Omija framework — brak kontekstu, poziomu logowania i routingu transportów. Zawsze używaj wstrzykniętego loggera.

→ Powrót do [Przeglądu logowania](./overview.md).
