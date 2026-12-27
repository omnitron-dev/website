---
sidebar_position: 4
id: "pl/titan/recipes/observability-stack"
slug: "/pl/docs/titan/recipes/observability-stack"
title: "Stos obserwowalności"
description: "Logi, metryki, ślady, kondycja — zbierane i przesyłane przez przekaźnik telemetrii."
locale: "pl"
canonicalId: "titan/recipes/observability-stack"
canonicalSha256: "d9fc71f442e472e7"
---

# Stos obserwowalności {#observability-stack}

Skomponuj sygnały potrzebne aplikacji: ustrukturyzowane logi, jawne metryki,
kontekst śledzenia oraz odpytywane kontrole kondycji. Opcjonalny przekaźnik
telemetrii przenosi rekordy dostarczone przez aplikację do docelowego
odbiornika dostarczonego przez aplikację. Żaden z tych modułów nie instaluje
automatycznie zewnętrznego backendu obserwowalności.

## Struktura {#shape}

| Komponent | Co otrzymuje aplikacja | Co dostarcza aplikacja |
| --- | --- | --- |
| Logger | Ustrukturyzowane logi Pino, procesory i transporty | Miejsca docelowe oraz ewentualny procesor kontekstu śledzenia |
| Metrics | Rejestr, próbki procesu, kolejka historii i adaptery pamięci masowej | Instrumentacja biznesowa/RPC, niestandardowe etykiety `app` oraz połączenie/schemat SQL |
| Tracing | Kontekst śledzenia i propagacja w zakresie asynchronicznym | Rejestracja/eksport spanów w razie potrzeby |
| Health | Wyniki wskaźników oraz opcjonalna usługa Netron RPC | Trasy sond HTTP oraz ewentualne niestandardowe kontrole zależności |
| Relay | Bufor o ograniczonym rozmiarze, opcjonalny WAL, obsługa ponowień/potwierdzeń | Mostki z sygnałów, uwierzytelniony transport i trwały odbiornik |

## Architektura {#architecture}

```mermaid
flowchart LR
  App[Application] --> Logs[Logger]
  App --> Metrics[MetricsService]
  App --> Context[Trace context]
  App --> Health[HealthService]
  Logs -- configured transport --> Dest[Log destination]
  Metrics -- flush --> History[(Metric storage)]
  History -- querySeries --> Charts[Application charts]
  App -- explicit emit calls --> Relay[Telemetry relay]
  Relay -- configured WAL and transport --> Sink[Application sink]
```

Strzałki oznaczone jako skonfigurowane lub jawne wymagają kodu aplikacji. Sam
kontekst śledzenia nie jest wyeksportowanym spanem z czasem trwania; historia
metryk nie jest wypełniana przez odczyt rejestru.

## `AppModule` — strona producenta {#appmodule--producer-side}

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';
import { TitanHealthModule } from '@omnitron-dev/titan-health';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanMetricsModule.forRoot({
      appName: 'my-service',
      collection: { enabled: true, process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
      retention: { maxAge: '24h' },
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
      enableCaching: true,
      cacheTtl: 1_000,
    }),
  ],
})
export class AppModule {}
```

Powoduje to uruchomienie lokalnego zbierania danych procesu w momencie
utworzenia dostawcy metryk. Historia w pamięci znika po restarcie. Aby zapewnić
trwałość, dostarcz adapter SQL, połączenie i schemat opisane w sekcji
[przechowywanie metryk](../modules/metrics.mdx#storage-and-commit-boundaries).
Opcje `collection.rpc` oraz `collection.custom` nie sterują instrumentacją
w czasie wykonywania.

## Podłączanie przekaźnika telemetrii {#wiring-the-telemetry-relay}

```typescript
import { TelemetryRelayService } from '@omnitron-dev/titan-telemetry-relay';

const relay = new TelemetryRelayService({
  role: 'producer',
  nodeId: 'service-node-1',
  buffer: { maxBufferSize: 10_000, flushIntervalMs: 5_000, maxBatchSize: 500 },
  wal: { directory: './data/telemetry-wal', maxSizeBytes: 10 * 1024 * 1024, maxSegments: 7 },
});
relay.setTransport(myAuthenticatedTransport); // application implementation
await relay.start();
relay.emitMetric('jobs_completed_total', 1, { queue: 'default' }, 'my-service');
// After stopping all producers:
await relay.stop();
```

Użyj stabilnego identyfikatora węzła oraz trwałego katalogu. `record` początkowo
przyjmuje dane do pamięci; zapisy do WAL następują podczas opróżniania bufora.
Awarie przed tą granicą, odrzucenia z powodu pełnego bufora o ograniczonym
rozmiarze oraz usuwanie segmentów WAL mogą spowodować utratę rekordów. Sprawdzaj
`stats()` pod kątem takich zdarzeń. WAL jest domyślnie włączony dla ról
producer i both; opcja `wal: false` go wyłącza. Przekaźnik nie ma wbudowanego
transportu Netron ani mostka dla loggera czy metryk.

## Pod agregatora {#aggregator-pod}

Zaimplementuj `TelemetryAggregator.ingest(nodeId, entries)` oraz `query(filter)`,
a następnie przekaż obiekt do `relay.setAggregator(...)`. Uwierzytelniony
handler odbierający wywołuje `relay.receive(nodeId, entries)`; przekaźnik nie
otwiera żadnego portu.

Zwracaj liczbę potwierdzonych rekordów dopiero po wykonaniu wymaganego trwałego
zapisu. Ponawiane partie mogą powtarzać rekordy, dlatego deduplikuj stabilne
identyfikatory wpisów w ramach każdego uwierzytelnionego producenta. Częściowe
potwierdzenie zachowuje cały zrzut do ponownego przesłania. Brak wbudowanych
eksporterów OTLP, Loki, Tempo ani Prometheus remote-write; korzystanie z tych
protokołów wymaga oddzielnej implementacji odbiornika.

## Propagacja śledzenia w Twoim kodzie {#trace-propagation-in-your-code}

```typescript
import { currentTrace, startSpan, withTrace } from '@omnitron-dev/titan/tracing';

await withTrace(startSpan(), async () => {
  const trace = currentTrace();
  logger.info({ traceId: trace?.traceId, spanId: trace?.spanId }, 'work started');
  await performWork();
});
```

`startSpan` tworzy kontekst; `withTrace` wiąże go z pracą asynchroniczną. Netron
przenosi ten kontekst przez obsługiwane wywołania RPC. Odczytywanie
`currentTrace()` w procesorze loggera pozwala spójnie dołączać identyfikatory.
Nie mierzy to czasu trwania spana ani nie wysyła śladu do zewnętrznego
kolektora.

## Typowa usługa z instrumentacją {#a-typical-instrumented-service}

Ten wrapper może być wywoływany przez usługę wokół operacji, którą chce zmierzyć:

```typescript
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export async function measure<T>(
  metrics: IMetricsService,
  method: string,
  operation: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const labels = { app: 'my-service', method };
  try {
    const result = await operation();
    metrics.recordTyped('counter', 'work_completed_total', labels, 1);
    return result;
  } catch (error) {
    metrics.recordTyped('counter', 'work_errors_total', labels, 1);
    throw error;
  } finally {
    metrics.recordTyped('histogram', 'work_duration_seconds', labels,
      (performance.now() - started) / 1000);
  }
}
```

Dbaj o to, aby zbiór wartości `method` był ograniczony. `recordTyped` zapisuje
zarówno do rejestru, jak i do kolejki historii; `await metrics.flush()` sprawia,
że zaakceptowane obserwacje stają się dostępne dla zapytań o historię.
Zapisywane tu obserwacje liczników są przyrostami, podczas gdy rejestr udostępnia
ich sumę skumulowaną. `@Metrics` to inna ścieżka: podłącz usługę jawnie
i oczekuj wyjścia wyłącznie z rejestru.

## Uwagi dotyczące łączenia między modułami {#cross-module-wiring-notes}

| Zagadnienie | Granica |
| --- | --- |
| Pomiar RPC | Jawna instrumentacja; `collection.rpc` nie instaluje żadnego automatycznego handlera |
| Sondy kondycji | `isAlive()` zwraca true, gdy możliwe jest wywołanie; `isReady()` odrzuca `unhealthy`, akceptuje `degraded`; routing HTTP leży po stronie kodu aplikacji |
| Tekst metryk | `getPrometheusText()` to opcjonalny eksport rejestru, niezależny od historii SQL |
| Przekaźnik | Aplikacja wywołuje emitery lub dostarcza mostek; brak automatycznej subskrypcji metryk/logów/spanów |
| Zapis SQL a dostarczanie przez przekaźnik | Zatwierdzenie metryk i potwierdzenie przekaźnika to osobne operacje; użyj transakcyjnej skrzynki nadawczej (transactional outbox), jeśli ich atomowość ma znaczenie |

## Lista kontrolna przed produkcją {#production-checklist}

- Zweryfikuj niestandardową obserwację poprzez standardową ścieżkę rejestracji, opróżniania bufora i odpytywania.
- Sprawdź odczyty strat/błędów kolejki i potwierdź odtwarzanie po restarcie dla wybranego magazynu danych.
- Zweryfikuj trasy sond oraz politykę dostępu z poziomu rzeczywistego klienta.
- Zatrzymaj producentów przed opróżnieniem przekaźnika; zapewnij czas na dokończenie oczekujących zapisów.
- Przetestuj potwierdzanie przez odbiornik, ponowienia oraz obsługę duplikatów podczas symulowanej awarii.
- Skonfiguruj scraper lub zewnętrzny eksporter tylko wtedy, gdy wdrożenie faktycznie tego wymaga.

## Zobacz także {#see-also}

- [Logowanie / Przegląd](../logging/overview.md) oraz dokumentacja poszczególnych stron
- [Śledzenie](../tracing.md) — pełna dokumentacja prymitywów śledzenia
- [`titan-metrics`](../modules/metrics.mdx) — pełna dokumentacja metryk
- [`titan-health`](../modules/health.mdx) — pełna dokumentacja kontroli kondycji
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — dokumentacja przekaźnika
- [Dobre praktyki / Obserwowalność](../best-practices/observability.md)
